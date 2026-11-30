// HU-4 · Reservas. Aquí se hacen cumplir las reglas: horario de atención, bloque libre,
// cruces con reservas propias, tope semanal, aforo, invitados y plazo de cancelación.
// Mismas respuestas que frontend/src/features/reservas/servicios/reservasService.js.
import { enTransaccion } from "../../config/prisma.js";
import {
  HORAS_MINIMAS_CANCELACION,
  LIMITE_MOTIVO,
  ROLES,
  TOPE_HORAS_SEMANA,
  esCorreoUlima,
  normalizarCorreo,
} from "../../constantes/reglas.js";
import { errorConflicto, errorNoEncontrado, errorProhibido, errorValidacion } from "../../utils/errores.js";
import { aMinutos, deFechaDb, esFecha, esHora, hoy, lunesDe, momento, sumarDias } from "../../utils/fechas.js";
import { bloquesDelDia } from "../disponibilidad/disponibilidad.servicio.js";
import * as repositorio from "./reservas.repositorio.js";

const horasDe = (bloque) => (aMinutos(bloque.hora_fin) - aMinutos(bloque.hora_inicio)) / 60;
const seCruzan = (a, b) => aMinutos(a.hora_inicio) < aMinutos(b.hora_fin) && aMinutos(b.hora_inicio) < aMinutos(a.hora_fin);

function limiteCancelacion(fecha, horaInicio) {
  const limite = momento(fecha, horaInicio);
  limite.setHours(limite.getHours() - HORAS_MINIMAS_CANCELACION);
  return limite;
}

// Reserva con bloque, espacio e invitados -> objeto que usan las pantallas.
// "FINALIZADA" no se guarda: es una CONFIRMADA cuyo bloque ya terminó.
function vistaReserva(reserva, ahora = new Date()) {
  const { bloque } = reserva;
  const fecha = deFechaDb(bloque.fecha);
  const finalizada = reserva.estado === "CONFIRMADA" && momento(fecha, bloque.hora_fin) <= ahora;
  const estado = finalizada ? "FINALIZADA" : reserva.estado;
  const limite = limiteCancelacion(fecha, bloque.hora_inicio);
  const { espacio } = bloque;
  return {
    id_reserva: reserva.id_reserva,
    codigo: reserva.codigo_reserva,
    estado,
    motivo: reserva.motivo,
    numero_asistentes: reserva.numero_asistentes,
    fecha,
    hora_inicio: bloque.hora_inicio,
    hora_fin: bloque.hora_fin,
    espacio: {
      id_espacio: espacio.id_espacio,
      codigo: espacio.codigo,
      nombre: espacio.nombre,
      pabellon: espacio.pabellon,
      piso: espacio.piso,
      aforo: espacio.aforo,
    },
    invitados: reserva.invitados.map(({ nombre, correo }) => ({ nombre, correo })),
    fecha_creacion: reserva.fecha_creacion,
    fecha_cancelacion: reserva.fecha_cancelacion,
    motivo_cancelacion: reserva.motivo_cancelacion,
    limite_cancelacion: limite.toISOString(),
    cancelable: estado === "CONFIRMADA" && ahora <= limite,
  };
}

async function horasUsadasEnSemana(idUsuario, lunes, db) {
  const reservas = await repositorio.confirmadasDeUsuario(idUsuario, lunes, sumarDias(lunes, 6), db);
  return reservas.reduce((total, r) => total + horasDe(r.bloque), 0);
}

const datosTope = (lunes, usadas) => ({
  lunes,
  domingo: sumarDias(lunes, 6),
  horasUsadas: usadas,
  tope: TOPE_HORAS_SEMANA,
  horasRestantes: Math.max(0, TOPE_HORAS_SEMANA - usadas),
});

function fechaValida(fecha, campo = "fecha") {
  if (!esFecha(fecha)) throw errorValidacion({ [campo]: "Usa una fecha válida en formato AAAA-MM-DD." });
  return fecha;
}

// ---------- Consultas ----------

// GET /reservas/resumen-semanal?fecha=AAAA-MM-DD
export async function resumenSemanal(idUsuario, fecha) {
  const lunes = lunesDe(fechaValida(fecha || hoy()));
  return datosTope(lunes, await horasUsadasEnSemana(idUsuario, lunes));
}

// GET /reservas/mias
export async function listarMisReservas(idUsuario) {
  const ahora = new Date();
  return (await repositorio.reservasDeUsuario(idUsuario))
    .map((r) => vistaReserva(r, ahora))
    .sort((a, b) => `${a.fecha} ${a.hora_inicio}`.localeCompare(`${b.fecha} ${b.hora_inicio}`));
}

// GET /reservas/:codigo — si no es del usuario se responde 404 (no se revela que existe).
export async function obtenerReserva(idUsuario, codigo) {
  const reserva = await repositorio.reservaPorCodigo(String(codigo));
  if (!reserva || reserva.id_usuario !== idUsuario) throw errorNoEncontrado("La reserva no existe.");
  return vistaReserva(reserva);
}

/**
 * GET /reservas/evaluar?espacio&fecha&hora_inicio&hora_fin
 * Revisión previa al abrir el formulario: tope semanal y cruce con otra reserva propia.
 * POST /reservas vuelve a validar todo.
 */
export async function evaluarBloque(idUsuario, consulta) {
  const fecha = fechaValida(consulta.fecha);
  const bloque = { hora_inicio: consulta.hora_inicio ?? consulta.hora, hora_fin: consulta.hora_fin };
  if (!esHora(bloque.hora_inicio) || !esHora(bloque.hora_fin) || aMinutos(bloque.hora_fin) <= aMinutos(bloque.hora_inicio)) {
    throw errorValidacion({ hora: "Indica hora_inicio y hora_fin válidas (HH:MM)." });
  }
  const lunes = lunesDe(fecha);
  const usadas = await horasUsadasEnSemana(idUsuario, lunes);
  const choque = (await repositorio.confirmadasDeUsuario(idUsuario, fecha, fecha)).find((r) => seCruzan(r.bloque, bloque));
  return {
    tope: datosTope(lunes, usadas),
    superaTope: usadas + horasDe(bloque) > TOPE_HORAS_SEMANA,
    choque: choque
      ? {
          codigo: choque.codigo_reserva,
          fecha,
          hora_inicio: choque.bloque.hora_inicio,
          hora_fin: choque.bloque.hora_fin,
          espacio: choque.bloque.espacio.nombre,
        }
      : null,
    idEspacio: Number(consulta.espacio ?? consulta.id_espacio),
  };
}

// GET /usuarios/buscar?correo=
// Nombre del invitado: el de su cuenta si está registrado; si no, se arma con el correo.
export async function buscarPersonaPorCorreo(correo) {
  const limpio = normalizarCorreo(correo);
  if (!esCorreoUlima(limpio)) throw errorValidacion({ correo: "Usa un correo @ulima.edu.pe." });
  const usuario = await repositorio.usuarioPorCorreo(limpio);
  if (usuario) return { nombre: `${usuario.nombres} ${usuario.apellidos}`, correo: limpio };
  const nombre = limpio
    .split("@")[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((parte) => parte.replace(/\d+$/, ""))
    .filter(Boolean)
    .map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1))
    .join(" ");
  return { nombre: nombre || limpio, correo: limpio };
}

// ---------- Crear ----------

function validarDatosReserva(datos, espacio, usuario) {
  const errores = {};
  const motivo = String(datos.motivo ?? "").trim();
  if (!motivo) errores.motivo = "Indica el motivo de la reserva.";
  else if (motivo.length > LIMITE_MOTIVO) errores.motivo = `Máximo ${LIMITE_MOTIVO} caracteres.`;

  const asistentes = Number(datos.numero_asistentes);
  if (!Number.isInteger(asistentes) || asistentes < 1) errores.numero_asistentes = "Indica al menos 1 asistente.";
  else if (asistentes > espacio.aforo) errores.numero_asistentes = `El aforo de ${espacio.codigo} es ${espacio.aforo} personas.`;

  const invitados = Array.isArray(datos.invitados) ? datos.invitados : [];
  if (Number.isInteger(asistentes) && invitados.length > Math.max(0, asistentes - 1)) {
    errores.invitados = "Hay más invitados que asistentes declarados (tú cuentas como uno).";
  } else {
    const correos = new Set();
    for (const invitado of invitados) {
      const correo = normalizarCorreo(invitado?.correo);
      if (!String(invitado?.nombre ?? "").trim() || !esCorreoUlima(correo)) {
        errores.invitados = "Cada invitado necesita nombre y correo @ulima.edu.pe.";
        break;
      }
      if (correo === usuario.correo || correos.has(correo)) {
        errores.invitados = "Hay invitados repetidos o te incluiste como invitado.";
        break;
      }
      correos.add(correo);
    }
  }
  return errores;
}

/**
 * POST /reservas
 * datos: { id_espacio, fecha, hora_inicio, motivo, numero_asistentes, invitados: [{ nombre, correo }] }
 * Los conflictos de negocio responden 409 con errores.tipo = OCUPADO | SOLAPAMIENTO | TOPE.
 */
export async function crearReserva(idUsuario, datos) {
  const usuario = await repositorio.usuarioPorId(idUsuario);
  if (!usuario) throw errorNoEncontrado("La cuenta no existe.");
  if (usuario.rol !== ROLES.ESTUDIANTE) throw errorProhibido("Solo los estudiantes pueden reservar.");

  const idEspacio = Number(datos.id_espacio);
  const espacio = Number.isInteger(idEspacio) ? await repositorio.espacioPorId(idEspacio) : null;
  if (!espacio) throw errorNoEncontrado("El espacio no existe.");
  if (espacio.estado !== "DISPONIBLE") throw errorConflicto(`${espacio.codigo} no admite reservas en este momento.`);

  // El bloque debe existir en el horario de atención de ese día y no haber empezado.
  const fecha = fechaValida(datos.fecha);
  const bloqueHorario = (await bloquesDelDia(idEspacio, fecha)).find((b) => b.hora_inicio === datos.hora_inicio);
  if (!bloqueHorario) throw errorValidacion({}, "El bloque elegido no está dentro del horario de atención.");
  if (momento(fecha, bloqueHorario.hora_inicio) <= new Date()) throw errorValidacion({}, "No puedes reservar un bloque que ya empezó.");

  const errores = validarDatosReserva(datos, espacio, usuario);
  if (Object.keys(errores).length) throw errorValidacion(errores);

  try {
    // Serializable: si dos personas reservan el mismo bloque a la vez, una de las dos falla.
    return await enTransaccion(
      async (tx) => {
        const existente = await repositorio.bloqueExistente(idEspacio, fecha, bloqueHorario.hora_inicio, tx);
        if (existente?.reservas.length) {
          throw errorConflicto("Otra persona acaba de reservar este bloque. Elige otro horario.", { tipo: "OCUPADO" });
        }

        const choque = (await repositorio.confirmadasDeUsuario(idUsuario, fecha, fecha, tx)).find((r) => seCruzan(r.bloque, bloqueHorario));
        if (choque) {
          throw errorConflicto(
            `Ya tienes la reserva ${choque.codigo_reserva} de ${choque.bloque.hora_inicio} a ${choque.bloque.hora_fin} ese día.`,
            { tipo: "SOLAPAMIENTO" },
          );
        }

        const usadas = await horasUsadasEnSemana(idUsuario, lunesDe(fecha), tx);
        if (usadas + horasDe(bloqueHorario) > TOPE_HORAS_SEMANA) {
          throw errorConflicto(`Superas el tope de ${TOPE_HORAS_SEMANA} horas semanales: ya tienes ${usadas} h reservadas esa semana.`, {
            tipo: "TOPE",
          });
        }

        // El bloque se crea la primera vez que alguien lo reserva.
        const bloque = existente ?? (await repositorio.crearBloque({ id_espacio: idEspacio, fecha, ...bloqueHorario }, tx));
        const correlativo = (await repositorio.ultimoCorrelativo(tx)) + 1;
        const reserva = await repositorio.crearReserva(
          {
            codigo_reserva: `RSV-${fecha.slice(0, 4)}-${String(correlativo).padStart(4, "0")}`,
            id_usuario: idUsuario,
            id_bloque: bloque.id_bloque,
            motivo: String(datos.motivo).trim(),
            numero_asistentes: Number(datos.numero_asistentes),
          },
          (datos.invitados ?? []).map((i) => ({ nombre: String(i.nombre).trim(), correo: normalizarCorreo(i.correo) })),
          tx,
        );
        return vistaReserva(reserva);
      },
      { isolationLevel: "Serializable" },
    );
  } catch (error) {
    // P2034: conflicto entre transacciones; P2002: otra transacción creó el mismo bloque primero.
    if (error.code === "P2034" || error.code === "P2002") {
      throw errorConflicto("Otra persona acaba de reservar este bloque. Elige otro horario.", { tipo: "OCUPADO" });
    }
    throw error;
  }
}

// ---------- Usadas por HU-2 al poner un espacio en mantenimiento o de baja ----------

async function confirmadasFuturasDeEspacio(idEspacio, db) {
  const ahora = new Date();
  return (await repositorio.confirmadasDeEspacioDesde(idEspacio, hoy(), db))
    .filter((r) => momento(deFechaDb(r.bloque.fecha), r.bloque.hora_fin) > ahora)
    .sort((a, b) => `${deFechaDb(a.bloque.fecha)} ${a.bloque.hora_inicio}`.localeCompare(`${deFechaDb(b.bloque.fecha)} ${b.bloque.hora_inicio}`));
}

// GET /espacios/:id/reservas-vigentes
export async function reservasVigentesDeEspacio(idEspacio) {
  return (await confirmadasFuturasDeEspacio(idEspacio)).map((r) => ({
    codigo: r.codigo_reserva,
    fecha: deFechaDb(r.bloque.fecha),
    hora_inicio: r.bloque.hora_inicio,
  }));
}

/**
 * La llama el servicio de HU-2 dentro de la transacción del cambio de estado.
 * Cancela las reservas vigentes del espacio y devuelve cuántas fueron.
 */
export async function cancelarReservasDeEspacio(tx, idEspacio, motivo) {
  const afectadas = await confirmadasFuturasDeEspacio(idEspacio, tx);
  if (afectadas.length === 0) return 0;
  await repositorio.cancelarVarias(
    afectadas.map((r) => r.id_reserva),
    `Cancelada por el encargado: ${motivo}`,
    tx,
  );
  return afectadas.length;
}

// ---------- Cancelar ----------

// PATCH /reservas/:codigo/cancelar  { motivo? }
export async function cancelarReserva(idUsuario, codigo, motivo) {
  const reserva = await repositorio.reservaPorCodigo(String(codigo));
  if (!reserva || reserva.id_usuario !== idUsuario) throw errorNoEncontrado("La reserva no existe.");

  const vista = vistaReserva(reserva);
  if (vista.estado !== "CONFIRMADA") throw errorConflicto("Esta reserva ya no se puede cancelar.");
  if (!vista.cancelable) {
    throw errorConflicto(`Solo puedes cancelar hasta ${HORAS_MINIMAS_CANCELACION} horas antes del inicio del bloque.`);
  }

  const detalle = String(motivo ?? "").trim().slice(0, LIMITE_MOTIVO);
  const cancelada = await repositorio.cancelar(
    reserva.id_reserva,
    detalle ? `Cancelada por el estudiante: ${detalle}` : "Cancelada por el estudiante.",
  );
  return vistaReserva(cancelada);
}

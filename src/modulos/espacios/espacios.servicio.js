// HU-2 · Catálogo y gestión de espacios.
// Mismas validaciones y respuestas que frontend/src/features/catalogo/servicios/espaciosService.js
// y utils/validaciones.js.
import { enTransaccion } from "../../config/prisma.js";
import { DIAS_SEMANA, ESTADOS_ESPACIO, LIMITES_ESPACIO, LIMITE_MOTIVO, PABELLONES, TRANSICIONES } from "../../constantes/reglas.js";
import { errorConflicto, errorNoEncontrado, errorValidacion } from "../../utils/errores.js";
import { aMinutos, deFechaDb, esHora, momento } from "../../utils/fechas.js";
import { cancelarReservasDeEspacio } from "../reservas/reservas.servicio.js";
import * as repositorio from "./espacios.repositorio.js";

const ORDEN_DIA = Object.fromEntries(DIAS_SEMANA.map((dia, i) => [dia, i]));
const FORMATO_CODIGO = /^[A-Z]-\d{3}$/;
const tieneErrores = (errores) => Object.keys(errores).length > 0;
const esEnteroEntre = (valor, min, max) => {
  if (valor === "" || valor === null || valor === undefined) return false;
  const n = Number(valor);
  return Number.isInteger(n) && n >= min && n <= max;
};

// Espacio con sus tablas hijas -> objeto que usan las pantallas.
export function vistaEspacio(espacio) {
  const { sede, tipo, equipamiento, horario, ...campos } = espacio;
  return {
    ...campos,
    sede: sede.nombre,
    tipo: tipo.nombre,
    equipamiento: equipamiento.map((r) => ({ id_equipamiento: r.id_equipamiento, nombre: r.equipamiento.nombre, cantidad: r.cantidad })),
    horario: [...horario].sort((a, b) => ORDEN_DIA[a.dia_semana] - ORDEN_DIA[b.dia_semana]),
  };
}

async function buscarOFallar(idEspacio) {
  const espacio = await repositorio.buscarPorId(idEspacio);
  if (!espacio) throw errorNoEncontrado("El espacio no existe o fue eliminado.");
  return espacio;
}

// ---------- Validaciones ----------

function esUrlDeFoto(url) {
  if (typeof url !== "string" || url.length > LIMITES_ESPACIO.urlFoto) return false;
  try {
    return ["http:", "https:"].includes(new URL(url).protocol);
  } catch {
    return false;
  }
}

// Devuelve el mensaje de error de la lista de fotos, o null si está bien.
function errorDeFotos(fotos) {
  if (!Array.isArray(fotos)) return "Envía las fotos como una lista de direcciones.";
  if (fotos.length > LIMITES_ESPACIO.fotos) return `Máximo ${LIMITES_ESPACIO.fotos} fotografías.`;
  if (new Set(fotos).size !== fotos.length) return "Hay fotografías repetidas.";
  if (!fotos.every(esUrlDeFoto)) return `Cada foto debe ser una dirección http:// o https:// de hasta ${LIMITES_ESPACIO.urlFoto} caracteres.`;
  return null;
}

async function validarDatosGenerales(datos, idActual = null) {
  const errores = {};
  const codigo = String(datos.codigo ?? "").trim().toUpperCase();
  const idSede = Number(datos.id_sede);
  const pabellon = PABELLONES.find((p) => p.nombre === datos.pabellon);
  const { sedes, tiposEspacio } = await repositorio.catalogos();

  if (!codigo) errores.codigo = "Ingresa el código del espacio.";
  else if (codigo.length > LIMITES_ESPACIO.codigo || !FORMATO_CODIGO.test(codigo)) {
    errores.codigo = "Usa el formato letra, guion y tres dígitos. Ejemplo: E-201.";
  } else if (pabellon && codigo[0] !== pabellon.prefijo) {
    errores.codigo = `En ${pabellon.nombre} el código empieza con ${pabellon.prefijo}-.`;
  } else if (Number.isInteger(idSede)) {
    // El código es único dentro de la sede.
    const existente = await repositorio.buscarPorCodigo(idSede, codigo);
    if (existente && existente.id_espacio !== idActual) errores.codigo = "Ya existe un espacio con este código en la sede.";
  }

  const nombre = String(datos.nombre ?? "").trim();
  if (!nombre) errores.nombre = "Ingresa el nombre del espacio.";
  else if (nombre.length > LIMITES_ESPACIO.nombre) errores.nombre = `Máximo ${LIMITES_ESPACIO.nombre} caracteres.`;

  if (!tiposEspacio.some((t) => t.id_tipo_espacio === Number(datos.id_tipo_espacio))) errores.id_tipo_espacio = "Elige el tipo de espacio.";
  if (!sedes.some((s) => s.id_sede === idSede)) errores.id_sede = "Elige la sede.";
  if (!pabellon) errores.pabellon = "Elige el pabellón.";
  if (!esEnteroEntre(datos.piso, 1, 15)) errores.piso = "Elige un piso entre 1 y 15.";
  if (!esEnteroEntre(datos.aforo, 1, 500)) errores.aforo = "Ingresa un aforo entero entre 1 y 500.";
  if (String(datos.descripcion ?? "").length > LIMITES_ESPACIO.descripcion) {
    errores.descripcion = `Máximo ${LIMITES_ESPACIO.descripcion} caracteres.`;
  }
  const errorFotos = errorDeFotos(datos.fotos ?? []);
  if (errorFotos) errores.fotos = errorFotos;
  return errores;
}

const filaEspacio = (datos) => ({
  codigo: String(datos.codigo).trim().toUpperCase(),
  nombre: String(datos.nombre).trim(),
  id_sede: Number(datos.id_sede),
  id_tipo_espacio: Number(datos.id_tipo_espacio),
  pabellon: datos.pabellon,
  piso: Number(datos.piso),
  aforo: Number(datos.aforo),
  descripcion: String(datos.descripcion ?? "").trim(),
});

// filas: [{ nombre, cantidad }] -> { índiceDeFila: mensaje }
function validarEquipamiento(filas) {
  const errores = {};
  const vistos = new Set();
  filas.forEach((fila, i) => {
    const nombre = String(fila?.nombre ?? "").trim();
    const clave = nombre.toLowerCase();
    if (!nombre) errores[i] = "Escribe el nombre del ítem.";
    else if (nombre.length > LIMITES_ESPACIO.nombreEquipamiento) errores[i] = `Máximo ${LIMITES_ESPACIO.nombreEquipamiento} caracteres.`;
    else if (vistos.has(clave)) errores[i] = "Este ítem ya está en la lista.";
    else if (!esEnteroEntre(fila.cantidad, 1, 999)) errores[i] = "La cantidad debe ser un entero entre 1 y 999.";
    vistos.add(clave);
  });
  return errores;
}

// horario: filas por día -> { dia_semana: mensaje } y { general } si no hay días abiertos.
function validarHorario(horario) {
  const errores = {};
  for (const fila of horario) {
    if (!DIAS_SEMANA.includes(fila?.dia_semana)) {
      errores.general = "Cada fila debe indicar un día válido (LUNES a DOMINGO).";
      return errores;
    }
  }
  const activos = horario.filter((f) => f.activo);
  for (const fila of activos) {
    const duracion = Number(fila.duracion_bloque ?? 60);
    if (!esHora(fila.hora_apertura) || !esHora(fila.hora_cierre)) {
      errores[fila.dia_semana] = "Indica la hora de apertura y la de cierre.";
    } else if (!esEnteroEntre(duracion, 15, 240)) {
      errores[fila.dia_semana] = "La duración del bloque debe estar entre 15 y 240 minutos.";
    } else if (aMinutos(fila.hora_cierre) <= aMinutos(fila.hora_apertura)) {
      errores[fila.dia_semana] = "El cierre debe ser posterior a la apertura.";
    } else if (aMinutos(fila.hora_cierre) - aMinutos(fila.hora_apertura) < duracion) {
      errores[fila.dia_semana] = "El rango no alcanza para un bloque completo.";
    }
  }
  if (activos.length === 0) errores.general = "Abre al menos un día de la semana.";
  return errores;
}

// Horario inicial de un espacio nuevo: lunes a sábado abierto, domingo cerrado.
const horarioPorDefecto = () =>
  DIAS_SEMANA.map((dia) => {
    const activo = dia !== "DOMINGO";
    return {
      dia_semana: dia,
      hora_apertura: activo ? "08:00" : null,
      hora_cierre: activo ? (dia === "SABADO" ? "14:00" : "22:00") : null,
      duracion_bloque: 60,
      activo,
    };
  });

// ---------- Consultas ----------

// GET /espacios -> { espacios, catalogos }
export async function cargarCatalogo() {
  const [espacios, catalogos] = await Promise.all([repositorio.listar(), repositorio.catalogos()]);
  return { espacios: espacios.map(vistaEspacio), catalogos };
}

// GET /espacios/conteo-reservas -> { vigentes: { idEspacio: n }, totales: { idEspacio: n } }
// "Vigente" = confirmada y con el bloque todavía por terminar.
export async function contarReservas() {
  const ahora = new Date();
  const vigentes = {};
  const totales = {};
  for (const { estado, bloque } of await repositorio.reservasConBloque()) {
    const id = bloque.id_espacio;
    totales[id] = (totales[id] ?? 0) + 1;
    if (estado === "CONFIRMADA" && momento(deFechaDb(bloque.fecha), bloque.hora_fin) > ahora) vigentes[id] = (vigentes[id] ?? 0) + 1;
  }
  return { vigentes, totales };
}

// ---------- Escrituras (solo encargado) ----------

// POST /espacios
export async function crearEspacio(datos) {
  const errores = await validarDatosGenerales(datos);
  if (tieneErrores(errores)) throw errorValidacion(errores);
  return vistaEspacio(await repositorio.crear({ ...filaEspacio(datos), estado: "DISPONIBLE" }, datos.fotos ?? [], horarioPorDefecto()));
}

// PUT /espacios/:id
export async function actualizarDatosGenerales(idEspacio, datos) {
  await buscarOFallar(idEspacio);
  const errores = await validarDatosGenerales(datos, idEspacio);
  if (tieneErrores(errores)) throw errorValidacion(errores);
  return vistaEspacio(await repositorio.actualizarDatos(idEspacio, filaEspacio(datos), datos.fotos ?? []));
}

// PUT /espacios/:id/equipamiento  [{ nombre, cantidad }] -> { espacio, catalogos }
export async function actualizarEquipamiento(idEspacio, filas) {
  if (!Array.isArray(filas)) throw errorValidacion({}, "Envía el equipamiento como una lista de { nombre, cantidad }.");
  const errores = validarEquipamiento(filas);
  if (tieneErrores(errores)) throw errorValidacion(errores);
  await buscarOFallar(idEspacio);
  await repositorio.reemplazarEquipamiento(
    idEspacio,
    filas.map((f) => ({ nombre: String(f.nombre).trim(), cantidad: Number(f.cantidad) })),
  );
  const [espacio, catalogos] = await Promise.all([repositorio.buscarPorId(idEspacio), repositorio.catalogos()]);
  return { espacio: vistaEspacio(espacio), catalogos };
}

// PUT /espacios/:id/horario  [{ dia_semana, hora_apertura, hora_cierre, duracion_bloque, activo }]
export async function actualizarHorario(idEspacio, horario) {
  if (!Array.isArray(horario)) throw errorValidacion({}, "Envía el horario como una lista con una fila por día.");
  const errores = validarHorario(horario);
  if (tieneErrores(errores)) throw errorValidacion(errores);
  await buscarOFallar(idEspacio);

  const filas = DIAS_SEMANA.map((dia) => {
    const fila = horario.find((f) => f.dia_semana === dia);
    const activo = Boolean(fila?.activo);
    return {
      dia_semana: dia,
      hora_apertura: activo ? fila.hora_apertura : null,
      hora_cierre: activo ? fila.hora_cierre : null,
      duracion_bloque: Number(fila?.duracion_bloque ?? 60),
      activo,
    };
  });
  await repositorio.reemplazarHorario(idEspacio, filas);
  return vistaEspacio(await repositorio.buscarPorId(idEspacio));
}

// PATCH /espacios/:id/estado  { estado, motivo } -> { espacio, canceladas }
// Si el espacio deja de estar disponible, sus reservas vigentes se cancelan (función de HU-4)
// en la misma transacción.
export async function cambiarEstadoEspacio(idEspacio, { estado, motivo }) {
  const actual = await buscarOFallar(idEspacio);
  if (!ESTADOS_ESPACIO.includes(estado) || !TRANSICIONES[actual.estado]?.includes(estado)) {
    throw errorConflicto("Este cambio de estado no está permitido.");
  }
  const texto = String(motivo ?? "").trim();
  if (estado !== "DISPONIBLE" && texto.length < 5) {
    throw errorValidacion({ motivo: "Explica el motivo del cambio (mínimo 5 caracteres)." });
  }
  if (texto.length > LIMITE_MOTIVO) throw errorValidacion({ motivo: `Máximo ${LIMITE_MOTIVO} caracteres.` });

  const canceladas = await enTransaccion(async (tx) => {
    await repositorio.actualizarEstado(idEspacio, estado, tx);
    return estado === "DISPONIBLE" ? 0 : cancelarReservasDeEspacio(tx, idEspacio, texto);
  });
  return { espacio: vistaEspacio(await repositorio.buscarPorId(idEspacio)), canceladas };
}

// DELETE /espacios/:id
// Solo se elimina un espacio que nunca tuvo reservas; para el resto, "dar de baja".
export async function eliminarEspacio(idEspacio) {
  const espacio = await buscarOFallar(idEspacio);
  const cantidad = await repositorio.contarReservasDeEspacio(idEspacio);
  if (cantidad > 0) {
    throw errorConflicto(`${espacio.codigo} tiene ${cantidad} reservas registradas y no se puede eliminar. Puedes darlo de baja.`);
  }
  await repositorio.eliminar(idEspacio);
}

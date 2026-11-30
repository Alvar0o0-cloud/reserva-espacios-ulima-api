// HU-3 · Disponibilidad y búsqueda.
// Los bloques libres no se guardan: se calculan con el horario de atención menos las reservas
// confirmadas. Mismas reglas y respuestas que frontend/src/features/disponibilidad/servicios/disponibilidadService.js.
import { errorNoEncontrado, errorValidacion } from "../../utils/errores.js";
import { claveDia, deFechaDb, esFecha, esHora, generarBloques, hoy, lunesDe, momento, sumarDias } from "../../utils/fechas.js";
import * as repositorio from "./disponibilidad.repositorio.js";

export const ESTADOS_CELDA = { LIBRE: "LIBRE", OCUPADO: "OCUPADO", MIA: "MIA", NO_DISPONIBLE: "NO_DISPONIBLE", CERRADO: "CERRADO" };
const ORDENES = ["proximidad", "aforo", "sede"];

const bloquesDeHorario = (horario) =>
  horario?.activo ? generarBloques(horario.hora_apertura, horario.hora_cierre, horario.duracion_bloque) : [];

// Con el horario ya cargado en el espacio.
const bloquesDeEspacio = (espacio, fecha) => bloquesDeHorario(espacio.horario.find((h) => h.dia_semana === claveDia(fecha)));

/**
 * Bloques que el horario de atención ofrece un día: [{ hora_inicio, hora_fin }].
 * La usa HU-4 para validar que el bloque pedido existe.
 */
export async function bloquesDelDia(idEspacio, fecha) {
  return bloquesDeHorario(await repositorio.horarioDelDia(idEspacio, claveDia(fecha)));
}

// Mapa "idEspacio|fecha|hora_inicio" -> id_usuario de la reserva confirmada.
async function mapaOcupacion(desde, hasta, idsEspacio) {
  const ocupados = new Map();
  for (const b of await repositorio.bloquesOcupados(desde, hasta, idsEspacio)) {
    ocupados.set(`${b.id_espacio}|${deFechaDb(b.fecha)}|${b.hora_inicio}`, b.reservas[0].id_usuario);
  }
  return ocupados;
}

const yaPaso = (fecha, hora, ahora) => momento(fecha, hora) <= ahora;

const libresDelDia = (espacio, fecha, ocupados, ahora) =>
  bloquesDeEspacio(espacio, fecha).filter(
    (b) => !yaPaso(fecha, b.hora_inicio, ahora) && !ocupados.has(`${espacio.id_espacio}|${fecha}|${b.hora_inicio}`),
  );

function resumenEspacio(espacio) {
  return {
    id_espacio: espacio.id_espacio,
    codigo: espacio.codigo,
    nombre: espacio.nombre,
    pabellon: espacio.pabellon,
    piso: espacio.piso,
    aforo: espacio.aforo,
    estado: espacio.estado,
    id_sede: espacio.id_sede,
    id_tipo_espacio: espacio.id_tipo_espacio,
    sede: espacio.sede.nombre,
    tipo: espacio.tipo.nombre,
    equipamiento: espacio.equipamiento.map((r) => ({ id_equipamiento: r.id_equipamiento, nombre: r.equipamiento.nombre, cantidad: r.cantidad })),
    foto: espacio.fotos[0]?.url ?? null,
  };
}

// "1,3" -> [1, 3]
const listaDeIds = (valor) =>
  String(valor ?? "")
    .split(",")
    .map((x) => Number(x.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);

function semanaDe(semana) {
  if (!esFecha(semana)) throw errorValidacion({ semana: "Indica la semana con una fecha AAAA-MM-DD." });
  return lunesDe(semana);
}

async function espacioDelCatalogo(idEspacio) {
  const espacio = await repositorio.buscarEspacio(idEspacio);
  if (!espacio || espacio.estado === "BAJA") throw errorNoEncontrado("El espacio no existe o ya no está en el catálogo.");
  return espacio;
}

// ---------- Consultas ----------

// GET /catalogos -> { sedes, tiposEspacio, equipamientos }
export const obtenerCatalogos = () => repositorio.catalogos();

/**
 * GET /disponibilidad/buscar?sede&tipos&aforoMin&equipamiento&fecha&desde&hasta&orden
 * Espacios disponibles que cumplen los filtros, con su próximo bloque libre en la franja elegida.
 */
export async function buscarEspacios(consulta) {
  const errores = {};
  const fecha = consulta.fecha || hoy();
  if (!esFecha(fecha)) errores.fecha = "Usa el formato AAAA-MM-DD.";
  if (consulta.desde && !esHora(consulta.desde)) errores.desde = "Usa el formato HH:MM.";
  if (consulta.hasta && !esHora(consulta.hasta)) errores.hasta = "Usa el formato HH:MM.";
  if (Object.keys(errores).length) throw errorValidacion(errores);

  const idSede = Number(consulta.sede ?? consulta.id_sede) || null;
  const tipos = listaDeIds(consulta.tipos);
  const equipamiento = listaDeIds(consulta.equipamiento);
  const aforoMin = Number(consulta.aforoMin) || 0;
  const desde = consulta.desde || "00:00";
  const hasta = consulta.hasta || "23:59";

  const espacios = await repositorio.buscarEspacios({
    estado: "DISPONIBLE",
    ...(idSede && { id_sede: idSede }),
    ...(tipos.length && { id_tipo_espacio: { in: tipos } }),
    ...(aforoMin && { aforo: { gte: aforoMin } }),
    AND: equipamiento.map((id) => ({ equipamiento: { some: { id_equipamiento: id } } })),
  });
  const ocupados = await mapaOcupacion(fecha, fecha, espacios.map((e) => e.id_espacio));
  const ahora = new Date();

  const resultados = espacios.map((espacio) => {
    const libres = libresDelDia(espacio, fecha, ocupados, ahora).filter((b) => b.hora_inicio >= desde && b.hora_fin <= hasta);
    return { ...resumenEspacio(espacio), proximoLibre: libres[0]?.hora_inicio ?? null, bloquesLibres: libres.length };
  });

  const porProximidad = (a, b) => (a.proximoLibre ?? "99:99").localeCompare(b.proximoLibre ?? "99:99") || a.codigo.localeCompare(b.codigo);
  const criterios = {
    proximidad: porProximidad,
    aforo: (a, b) => a.aforo - b.aforo || porProximidad(a, b),
    sede: (a, b) => a.sede.localeCompare(b.sede) || a.codigo.localeCompare(b.codigo),
  };
  return resultados.sort(criterios[ORDENES.includes(consulta.orden) ? consulta.orden : "proximidad"]);
}

/**
 * GET /espacios/:id/disponibilidad?semana=AAAA-MM-DD
 * Grilla semanal: días (columnas), horas (filas) y estado de cada celda ("fecha|hora").
 */
export async function obtenerSemana(idEspacio, semana, idUsuario) {
  const lunes = semanaDe(semana);
  const espacio = await espacioDelCatalogo(idEspacio);
  const fechas = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
  const ocupados = await mapaOcupacion(fechas[0], fechas[6], [idEspacio]);
  const ahora = new Date();

  const bloquesPorDia = Object.fromEntries(fechas.map((f) => [f, bloquesDeEspacio(espacio, f)]));
  // El domingo solo se muestra si el espacio atiende ese día.
  const dias = fechas.filter((f, i) => i < 6 || bloquesPorDia[f].length > 0);
  const horas = [...new Set(dias.flatMap((f) => bloquesPorDia[f].map((b) => b.hora_inicio)))].sort();

  const celdas = {};
  const resumen = { libres: 0, ocupados: 0, mias: 0 };
  for (const fecha of dias) {
    for (const hora of horas) {
      const bloque = bloquesPorDia[fecha].find((b) => b.hora_inicio === hora);
      const clave = `${fecha}|${hora}`;
      if (!bloque) {
        celdas[clave] = { estado: ESTADOS_CELDA.CERRADO };
        continue;
      }
      const duenio = ocupados.get(`${idEspacio}|${fecha}|${hora}`);
      let estado = ESTADOS_CELDA.LIBRE;
      if (duenio !== undefined) estado = duenio === idUsuario ? ESTADOS_CELDA.MIA : ESTADOS_CELDA.OCUPADO;
      else if (espacio.estado !== "DISPONIBLE" || yaPaso(fecha, hora, ahora)) estado = ESTADOS_CELDA.NO_DISPONIBLE;

      if (estado === ESTADOS_CELDA.LIBRE) resumen.libres += 1;
      if (estado === ESTADOS_CELDA.OCUPADO) resumen.ocupados += 1;
      if (estado === ESTADOS_CELDA.MIA) resumen.mias += 1;
      celdas[clave] = { estado, fecha, hora_inicio: bloque.hora_inicio, hora_fin: bloque.hora_fin };
    }
  }
  return { espacio: resumenEspacio(espacio), dias, horas, celdas, resumen };
}

// GET /espacios/:id/similares?semana=AAAA-MM-DD
// Hasta 3 espacios del mismo tipo con bloques libres esa semana.
export async function espaciosSimilares(idEspacio, semana) {
  const lunes = semanaDe(semana);
  const base = await repositorio.buscarEspacio(idEspacio);
  if (!base) return [];
  const fechas = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
  const candidatos = await repositorio.buscarEspacios({
    estado: "DISPONIBLE",
    id_tipo_espacio: base.id_tipo_espacio,
    id_espacio: { not: base.id_espacio },
  });
  const ocupados = await mapaOcupacion(fechas[0], fechas[6], candidatos.map((e) => e.id_espacio));
  const ahora = new Date();

  return candidatos
    .map((espacio) => ({
      ...resumenEspacio(espacio),
      bloquesLibres: fechas.reduce((total, f) => total + libresDelDia(espacio, f, ocupados, ahora).length, 0),
    }))
    .filter((e) => e.bloquesLibres > 0)
    .sort((a, b) => b.bloquesLibres - a.bloquesLibres)
    .slice(0, 3);
}

// GET /espacios/:id/libres-hoy -> cantidad de bloques que todavía se pueden reservar hoy.
export async function bloquesLibresHoy(idEspacio) {
  const espacio = await repositorio.buscarEspacio(idEspacio);
  if (!espacio || espacio.estado !== "DISPONIBLE") return 0;
  const fecha = hoy();
  const ocupados = await mapaOcupacion(fecha, fecha, [idEspacio]);
  return libresDelDia(espacio, fecha, ocupados, new Date()).length;
}

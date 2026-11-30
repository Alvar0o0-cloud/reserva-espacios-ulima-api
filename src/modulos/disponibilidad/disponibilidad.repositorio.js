// HU-3 · Repositorio de disponibilidad. Solo LEE tablas de otras HU:
// ESPACIO y HORARIO_ATENCION (HU-2), BLOQUE_HORARIO y RESERVA (HU-4).
import { prisma } from "../../config/prisma.js";
import { aFechaDb } from "../../utils/fechas.js";

const INCLUIR = {
  sede: true,
  tipo: true,
  fotos: { orderBy: { orden: "asc" }, take: 1 },
  equipamiento: { include: { equipamiento: true }, orderBy: { id_equipamiento: "asc" } },
  horario: true,
};

export async function catalogos() {
  const [sedes, tiposEspacio, equipamientos] = await Promise.all([
    prisma.sede.findMany({ orderBy: { id_sede: "asc" } }),
    prisma.tipoEspacio.findMany({ orderBy: { id_tipo_espacio: "asc" } }),
    prisma.equipamiento.findMany({ orderBy: { id_equipamiento: "asc" } }),
  ]);
  return { sedes, tiposEspacio, equipamientos };
}

export const buscarEspacios = (where) => prisma.espacio.findMany({ where, include: INCLUIR, orderBy: { codigo: "asc" } });

export const buscarEspacio = (idEspacio) => prisma.espacio.findUnique({ where: { id_espacio: idEspacio }, include: INCLUIR });

export const horarioDelDia = (idEspacio, diaSemana) =>
  prisma.horarioAtencion.findUnique({ where: { id_espacio_dia_semana: { id_espacio: idEspacio, dia_semana: diaSemana } } });

// Bloques con una reserva CONFIRMADA entre dos fechas, con el dueño de esa reserva.
export const bloquesOcupados = (desde, hasta, idsEspacio) =>
  prisma.bloqueHorario.findMany({
    where: {
      fecha: { gte: aFechaDb(desde), lte: aFechaDb(hasta) },
      ...(idsEspacio && { id_espacio: { in: idsEspacio } }),
      reservas: { some: { estado: "CONFIRMADA" } },
    },
    select: {
      id_espacio: true,
      fecha: true,
      hora_inicio: true,
      reservas: { where: { estado: "CONFIRMADA" }, select: { id_usuario: true }, take: 1 },
    },
  });

// HU-4 · Repositorio de reservas: BLOQUE_HORARIO, RESERVA y RESERVA_INVITADO.
// Lee ESPACIO (HU-2) y USUARIO (HU-1). Las funciones que corren dentro de una
// transacción reciben "db" (por defecto, prisma).
import { prisma } from "../../config/prisma.js";
import { aFechaDb } from "../../utils/fechas.js";

const INCLUIR = {
  bloque: { include: { espacio: true } },
  invitados: { orderBy: { id_invitado: "asc" } },
};

export const reservasDeUsuario = (idUsuario) => prisma.reserva.findMany({ where: { id_usuario: idUsuario }, include: INCLUIR });

export const reservaPorCodigo = (codigo) => prisma.reserva.findUnique({ where: { codigo_reserva: codigo }, include: INCLUIR });

// Reservas CONFIRMADA de un usuario con el bloque entre dos fechas (inclusive).
export const confirmadasDeUsuario = (idUsuario, desde, hasta, db = prisma) =>
  db.reserva.findMany({
    where: { id_usuario: idUsuario, estado: "CONFIRMADA", bloque: { fecha: { gte: aFechaDb(desde), lte: aFechaDb(hasta) } } },
    include: { bloque: { include: { espacio: true } } },
  });

export const usuarioPorId = (idUsuario) => prisma.usuario.findUnique({ where: { id_usuario: idUsuario } });

export const usuarioPorCorreo = (correo) => prisma.usuario.findUnique({ where: { correo } });

export const espacioPorId = (idEspacio) => prisma.espacio.findUnique({ where: { id_espacio: idEspacio } });

// Bloque ya creado para ese espacio, fecha y hora, con sus reservas confirmadas.
export const bloqueExistente = (idEspacio, fecha, horaInicio, db = prisma) =>
  db.bloqueHorario.findUnique({
    where: { id_espacio_fecha_hora_inicio: { id_espacio: idEspacio, fecha: aFechaDb(fecha), hora_inicio: horaInicio } },
    include: { reservas: { where: { estado: "CONFIRMADA" } } },
  });

export const crearBloque = (datos, db = prisma) => db.bloqueHorario.create({ data: { ...datos, fecha: aFechaDb(datos.fecha) } });

// Mayor número correlativo usado en los códigos RSV-AAAA-NNNN.
export async function ultimoCorrelativo(db = prisma) {
  const [fila] = await db.$queryRaw`SELECT COALESCE(MAX(CAST(split_part(codigo_reserva, '-', 3) AS INTEGER)), 0) AS maximo FROM reserva`;
  return Number(fila.maximo);
}

export const crearReserva = (datos, invitados, db = prisma) =>
  db.reserva.create({ data: { ...datos, invitados: { create: invitados } }, include: INCLUIR });

// Reservas CONFIRMADA de un espacio con el bloque desde una fecha (las que aún pueden estar vigentes).
export const confirmadasDeEspacioDesde = (idEspacio, desde, db = prisma) =>
  db.reserva.findMany({
    where: { estado: "CONFIRMADA", bloque: { id_espacio: idEspacio, fecha: { gte: aFechaDb(desde) } } },
    include: { bloque: true },
  });

export const cancelarVarias = (idsReserva, motivo, db = prisma) =>
  db.reserva.updateMany({
    where: { id_reserva: { in: idsReserva } },
    data: { estado: "CANCELADA", fecha_cancelacion: new Date(), motivo_cancelacion: motivo },
  });

export const cancelar = (idReserva, motivo) =>
  prisma.reserva.update({
    where: { id_reserva: idReserva },
    data: { estado: "CANCELADA", fecha_cancelacion: new Date(), motivo_cancelacion: motivo },
    include: INCLUIR,
  });

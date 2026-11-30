// HU-2 · Repositorio del catálogo: ESPACIO y sus tablas hijas (FOTO_ESPACIO,
// ESPACIO_EQUIPAMIENTO, HORARIO_ATENCION) más los catálogos SEDE, TIPO_ESPACIO y EQUIPAMIENTO.
// Las funciones que escriben dentro de una transacción reciben "db" (por defecto, prisma).
import { prisma } from "../../config/prisma.js";

const INCLUIR = {
  sede: true,
  tipo: true,
  fotos: { orderBy: { orden: "asc" } },
  equipamiento: { include: { equipamiento: true }, orderBy: { id_equipamiento: "asc" } },
  horario: true,
};

export const listar = () => prisma.espacio.findMany({ include: INCLUIR, orderBy: { id_espacio: "asc" } });

export const buscarPorId = (idEspacio, db = prisma) => db.espacio.findUnique({ where: { id_espacio: idEspacio }, include: INCLUIR });

export const buscarPorCodigo = (idSede, codigo) =>
  prisma.espacio.findUnique({ where: { id_sede_codigo: { id_sede: idSede, codigo } } });

export async function catalogos() {
  const [sedes, tiposEspacio, equipamientos] = await Promise.all([
    prisma.sede.findMany({ orderBy: { id_sede: "asc" } }),
    prisma.tipoEspacio.findMany({ orderBy: { id_tipo_espacio: "asc" } }),
    prisma.equipamiento.findMany({ orderBy: { id_equipamiento: "asc" } }),
  ]);
  return { sedes, tiposEspacio, equipamientos };
}

// Reservas con el espacio y el fin de su bloque (para contar vigentes y totales).
export const reservasConBloque = () =>
  prisma.reserva.findMany({ select: { estado: true, bloque: { select: { id_espacio: true, fecha: true, hora_fin: true } } } });

export const contarReservasDeEspacio = (idEspacio) => prisma.reserva.count({ where: { bloque: { id_espacio: idEspacio } } });

const filasFotos = (urls) => urls.map((url, i) => ({ url, orden: i + 1 }));

export const crear = (fila, urls, horario) =>
  prisma.espacio.create({
    data: { ...fila, fotos: { create: filasFotos(urls) }, horario: { create: horario } },
    include: INCLUIR,
  });

export async function actualizarDatos(idEspacio, fila, urls) {
  const [, espacio] = await prisma.$transaction([
    prisma.fotoEspacio.deleteMany({ where: { id_espacio: idEspacio } }),
    prisma.espacio.update({ where: { id_espacio: idEspacio }, data: { ...fila, fotos: { create: filasFotos(urls) } }, include: INCLUIR }),
  ]);
  return espacio;
}

// filas: [{ nombre, cantidad }]. Un nombre nuevo se agrega al catálogo EQUIPAMIENTO.
export function reemplazarEquipamiento(idEspacio, filas) {
  return prisma.$transaction(async (tx) => {
    const relaciones = [];
    for (const { nombre, cantidad } of filas) {
      const item =
        (await tx.equipamiento.findFirst({ where: { nombre: { equals: nombre, mode: "insensitive" } } })) ??
        (await tx.equipamiento.create({ data: { nombre } }));
      relaciones.push({ id_espacio: idEspacio, id_equipamiento: item.id_equipamiento, cantidad });
    }
    await tx.espacioEquipamiento.deleteMany({ where: { id_espacio: idEspacio } });
    await tx.espacioEquipamiento.createMany({ data: relaciones });
  });
}

// filas: una por día ({ dia_semana, hora_apertura, hora_cierre, duracion_bloque, activo }).
export const reemplazarHorario = (idEspacio, filas) =>
  prisma.$transaction(
    filas.map((fila) =>
      prisma.horarioAtencion.upsert({
        where: { id_espacio_dia_semana: { id_espacio: idEspacio, dia_semana: fila.dia_semana } },
        update: fila,
        create: { ...fila, id_espacio: idEspacio },
      }),
    ),
  );

export const actualizarEstado = (idEspacio, estado, db = prisma) =>
  db.espacio.update({ where: { id_espacio: idEspacio }, data: { estado } });

// Fotos, equipamiento y horario se borran en cascada.
export const eliminar = (idEspacio) =>
  prisma.$transaction([
    prisma.bloqueHorario.deleteMany({ where: { id_espacio: idEspacio } }),
    prisma.espacio.delete({ where: { id_espacio: idEspacio } }),
  ]);

// Carga los datos de prueba (prisma/semilla.json, la misma semilla del frontend).
// Se puede correr varias veces: los catálogos se actualizan con upsert y las tablas
// grandes se insertan saltando lo que ya existe. Las contraseñas se guardan cifradas.
//   npx prisma db seed
import { readFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { prisma } from "../src/config/prisma.js";
import { aFechaDb } from "../src/utils/fechas.js";

const semilla = JSON.parse(readFileSync(new URL("./semilla.json", import.meta.url), "utf8"));

// upsert fila por fila usando la llave primaria
async function upsertTodos(modelo, filas, llave) {
  for (const fila of filas) {
    const where = typeof llave === "function" ? llave(fila) : { [llave]: fila[llave] };
    await prisma[modelo].upsert({ where, update: fila, create: fila });
  }
  return filas.length;
}

// Tras insertar con ids fijos, el siguiente id automático debe continuar después del mayor.
async function ajustarSecuencia(tabla, columna) {
  await prisma.$executeRawUnsafe(
    `SELECT setval(pg_get_serial_sequence('"${tabla}"', '${columna}'), COALESCE((SELECT MAX("${columna}") FROM "${tabla}"), 0) + 1, false)`,
  );
}

async function main() {
  // En Render el seed corre en cada despliegue: solo carga datos la primera vez,
  // para no pisar lo que los usuarios cambien después.
  if (process.env.SEMILLA_SOLO_SI_VACIA === "1" && (await prisma.usuario.count()) > 0) {
    console.log("La base ya tiene datos: no se vuelve a cargar la semilla.");
    return;
  }

  const resumen = {};

  // HU-2 · catálogos y espacios
  resumen.sede = await upsertTodos("sede", semilla.sede, "id_sede");
  resumen.tipo_espacio = await upsertTodos("tipoEspacio", semilla.tipo_espacio, "id_tipo_espacio");
  resumen.equipamiento = await upsertTodos("equipamiento", semilla.equipamiento, "id_equipamiento");
  resumen.espacio = await upsertTodos("espacio", semilla.espacio, "id_espacio");
  resumen.foto_espacio = await upsertTodos("fotoEspacio", semilla.foto_espacio, "id_foto");
  resumen.espacio_equipamiento = await upsertTodos("espacioEquipamiento", semilla.espacio_equipamiento, (f) => ({
    id_espacio_id_equipamiento: { id_espacio: f.id_espacio, id_equipamiento: f.id_equipamiento },
  }));
  resumen.horario_atencion = await upsertTodos("horarioAtencion", semilla.horario_atencion, "id_horario");

  // HU-1 · usuarios con contraseña cifrada
  const usuarios = await Promise.all(
    semilla.usuario.map(async (u) => ({ ...u, contrasena: await bcrypt.hash(u.contrasena, 10) })),
  );
  resumen.usuario = await upsertTodos("usuario", usuarios, "id_usuario");

  // HU-4 · bloques, reservas e invitados (tablas grandes: inserción en lote)
  const bloques = await prisma.bloqueHorario.createMany({
    data: semilla.bloque_horario.map((b) => ({ ...b, fecha: aFechaDb(b.fecha) })),
    skipDuplicates: true,
  });
  const reservas = await prisma.reserva.createMany({
    data: semilla.reserva.map((r) => ({
      ...r,
      fecha_creacion: new Date(r.fecha_creacion),
      fecha_cancelacion: r.fecha_cancelacion ? new Date(r.fecha_cancelacion) : null,
    })),
    skipDuplicates: true,
  });
  const invitados = await prisma.reservaInvitado.createMany({ data: semilla.reserva_invitado, skipDuplicates: true });
  resumen.bloque_horario = `${bloques.count} nuevos de ${semilla.bloque_horario.length}`;
  resumen.reserva = `${reservas.count} nuevas de ${semilla.reserva.length}`;
  resumen.reserva_invitado = `${invitados.count} nuevos de ${semilla.reserva_invitado.length}`;

  const secuencias = [
    ["sede", "id_sede"],
    ["tipo_espacio", "id_tipo_espacio"],
    ["equipamiento", "id_equipamiento"],
    ["espacio", "id_espacio"],
    ["foto_espacio", "id_foto"],
    ["horario_atencion", "id_horario"],
    ["usuario", "id_usuario"],
    ["bloque_horario", "id_bloque"],
    ["reserva", "id_reserva"],
    ["reserva_invitado", "id_invitado"],
  ];
  for (const [tabla, columna] of secuencias) await ajustarSecuencia(tabla, columna);

  console.table(resumen);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

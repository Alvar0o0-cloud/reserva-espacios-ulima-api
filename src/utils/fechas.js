// Las fechas de bloque_horario se guardan como DATE; el frontend las usa como "AAAA-MM-DD".

// Date de Prisma (columna DATE) -> "2026-11-18"
export const aTextoFecha = (fecha) => fecha.toISOString().slice(0, 10);

// "2026-11-18" -> Date para guardar o filtrar en una columna DATE
export const aFechaDb = (texto) => new Date(`${texto}T00:00:00.000Z`);

// Fechas como texto "AAAA-MM-DD" y horas como "HH:MM", igual que el frontend (src/utils/fechas.js).
// El proceso corre con TZ=America/Lima (config/env.js): "hoy" y "ahora" son hora de Lima
// aunque el servidor de Render esté en UTC.

const CLAVES_DIA = ["DOMINGO", "LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES", "SABADO"];
const dosDigitos = (n) => String(n).padStart(2, "0");

// ¿"2026-11-31" es una fecha real?
export function esFecha(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(texto ?? ""))) return false;
  const [a, m, d] = texto.split("-").map(Number);
  const f = new Date(a, m - 1, d);
  return f.getFullYear() === a && f.getMonth() === m - 1 && f.getDate() === d;
}

export const esHora = (texto) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(texto ?? ""));

// "AAAA-MM-DD" -> Date local a mediodía (evita saltos por zona horaria).
function aFechaLocal(texto) {
  const [a, m, d] = texto.split("-").map(Number);
  return new Date(a, m - 1, d, 12);
}

const textoDe = (fecha) => `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}`;

export const hoy = () => textoDe(new Date());

export function sumarDias(texto, dias) {
  const f = aFechaLocal(texto);
  f.setDate(f.getDate() + dias);
  return textoDe(f);
}

// Lunes de la semana a la que pertenece la fecha.
export function lunesDe(texto) {
  const f = aFechaLocal(texto);
  f.setDate(f.getDate() - ((f.getDay() + 6) % 7));
  return textoDe(f);
}

export const claveDia = (texto) => CLAVES_DIA[aFechaLocal(texto).getDay()];

// Momento exacto (Date) de una fecha y hora de Lima.
export function momento(fecha, hora) {
  const [a, m, d] = fecha.split("-").map(Number);
  const [h, min] = hora.split(":").map(Number);
  return new Date(a, m - 1, d, h, min);
}

export function aMinutos(hora) {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
}

export const aHora = (minutos) => `${dosDigitos(Math.floor(minutos / 60))}:${dosDigitos(minutos % 60)}`;

// Bloques completos entre la apertura y el cierre: [{ hora_inicio, hora_fin }]
export function generarBloques(horaApertura, horaCierre, duracionBloque) {
  if (!horaApertura || !horaCierre || !duracionBloque) return [];
  const fin = aMinutos(horaCierre);
  const paso = Number(duracionBloque);
  const bloques = [];
  for (let t = aMinutos(horaApertura); t + paso <= fin; t += paso) {
    bloques.push({ hora_inicio: aHora(t), hora_fin: aHora(t + paso) });
  }
  return bloques;
}

// ---- Columnas DATE de PostgreSQL ----
// "2026-11-18" -> Date para guardar o filtrar
export const aFechaDb = (texto) => new Date(`${texto}T00:00:00.000Z`);
// Date leído de la base -> "2026-11-18"
export const deFechaDb = (fecha) => fecha.toISOString().slice(0, 10);

// Recorrido automático de todo el API (82 comprobaciones de las 4 HU).
// Uso: con el API corriendo (npm run dev) y la base local con la semilla recién cargada:
//   npm run probar
// Opcional: API_URL=http://... y LOG_API=archivo-de-log-del-servidor (para probar el código de recuperación).
// Importante: crea, cambia y cancela datos. Úsalo solo con tu base local y luego: npm run db:reiniciar
import { readFileSync } from "node:fs";

const API = process.env.API_URL ?? "http://localhost:3000";
const LOG = process.env.LOG_API;
const semilla = JSON.parse(readFileSync(new URL("../prisma/semilla.json", import.meta.url), "utf8"));
const CLAVE = semilla.usuario[0].contrasena; // contraseña de prueba de la semilla (no se imprime)

const resultados = [];
function revisar(nombre, ok, detalle = "") {
  resultados.push({ ok, nombre, detalle: ok ? "" : String(detalle).slice(0, 160) });
}

async function llamar(metodo, ruta, { token, cuerpo, query } = {}) {
  const url = new URL(API + ruta);
  for (const [k, v] of Object.entries(query ?? {})) url.searchParams.set(k, v);
  const r = await fetch(url, {
    method: metodo,
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const texto = await r.text();
  let datos = null;
  try { datos = texto ? JSON.parse(texto) : null; } catch { datos = texto; }
  return { status: r.status, datos };
}

const login = async (correo, contrasena = CLAVE) => (await llamar("POST", "/auth/login", { cuerpo: { correo, contrasena } })).datos?.token;

// ---------------- HU-1 ----------------
let r = await llamar("POST", "/auth/login", { cuerpo: { correo: "camila.rojas@ulima.edu.pe", contrasena: CLAVE } });
revisar("HU1 login correcto -> 200 con token", r.status === 200 && r.datos.token && r.datos.usuario.correo === "camila.rojas@ulima.edu.pe", JSON.stringify(r));
revisar("HU1 login no devuelve contraseña", r.status === 200 && !("contrasena" in r.datos.usuario) && !("codigo_recuperacion" in r.datos.usuario));
const tCamila = r.datos.token;
r = await llamar("POST", "/auth/login", { cuerpo: { correo: "camila.rojas@ulima.edu.pe", contrasena: "Mala12345" } });
revisar("HU1 login contraseña mala -> 401", r.status === 401, JSON.stringify(r));
r = await llamar("POST", "/auth/login", { cuerpo: {} });
revisar("HU1 login vacío -> 400", r.status === 400 && r.datos.errores.correo, JSON.stringify(r));

const sufijo = Date.now().toString().slice(-6);
const correoNuevo = `prueba.api${sufijo}@ulima.edu.pe`;
const nuevo = { nombres: "Prueba", apellidos: "Api", correo: correoNuevo, contrasena: "Clave1234", rol: "ESTUDIANTE", carrera: "Derecho", ciclo: "Tercero" };
r = await llamar("POST", "/auth/registro", { cuerpo: nuevo });
revisar("HU1 registro -> 201", r.status === 201 && r.datos.correo === correoNuevo && !("contrasena" in r.datos), JSON.stringify(r));
r = await llamar("POST", "/auth/registro", { cuerpo: nuevo });
revisar("HU1 registro repetido -> 409", r.status === 409 && r.datos.errores.correo, JSON.stringify(r));
r = await llamar("POST", "/auth/registro", { cuerpo: { correo: "x@gmail.com", contrasena: "corta" } });
revisar("HU1 registro inválido -> 400 por campo", r.status === 400 && r.datos.errores.correo && r.datos.errores.contrasena && r.datos.errores.nombres, JSON.stringify(r));
r = await llamar("POST", "/auth/registro", { cuerpo: { ...nuevo, correo: `enc${sufijo}@ulima.edu.pe`, rol: "ENCARGADO", id_sede: 99 } });
revisar("HU1 registro encargado sede inválida -> 400", r.status === 400 && r.datos.errores.id_sede, JSON.stringify(r));

let tNuevo = await login(correoNuevo, "Clave1234");
revisar("HU1 login del registrado", Boolean(tNuevo));
r = await llamar("PUT", "/usuarios/me", { token: tNuevo, cuerpo: { nombres: "Prueba Editada", apellidos: "Api", carrera: "Arquitectura", ciclo: "Cuarto" } });
revisar("HU1 actualizar perfil -> 200", r.status === 200 && r.datos.nombres === "Prueba Editada" && r.datos.carrera === "Arquitectura", JSON.stringify(r));
r = await llamar("PUT", "/usuarios/me", { token: tNuevo, cuerpo: { nombres: "", apellidos: "Api", carrera: "Inventada", ciclo: "Cuarto" } });
revisar("HU1 perfil inválido -> 400", r.status === 400 && r.datos.errores.nombres && r.datos.errores.carrera, JSON.stringify(r));
r = await llamar("PUT", "/usuarios/me", { cuerpo: { nombres: "X" } });
revisar("HU1 sin token -> 401", r.status === 401, JSON.stringify(r));
r = await llamar("PUT", "/usuarios/me", { token: "token.falso.123", cuerpo: { nombres: "X" } });
revisar("HU1 token falso -> 401", r.status === 401, JSON.stringify(r));
r = await llamar("PUT", "/usuarios/me/contrasena", { token: tNuevo, cuerpo: { actual: "Otra1234", nueva: "Nueva1234" } });
revisar("HU1 cambiar contraseña con actual mala -> 400", r.status === 400 && r.datos.errores.actual, JSON.stringify(r));
r = await llamar("PUT", "/usuarios/me/contrasena", { token: tNuevo, cuerpo: { actual: "Clave1234", nueva: "Nueva1234" } });
revisar("HU1 cambiar contraseña -> 204", r.status === 204, JSON.stringify(r));
revisar("HU1 login con la nueva contraseña", Boolean(await login(correoNuevo, "Nueva1234")));

r = await llamar("POST", "/auth/recuperar", { cuerpo: { correo: correoNuevo } });
revisar("HU1 recuperar -> 200 mensaje", r.status === 200 && r.datos.mensaje, JSON.stringify(r));
r = await llamar("POST", "/auth/recuperar", { cuerpo: { correo: "no.existe@ulima.edu.pe" } });
revisar("HU1 recuperar correo inexistente -> misma respuesta", r.status === 200 && r.datos.mensaje, JSON.stringify(r));
await new Promise((res) => setTimeout(res, 500));
if (LOG) {
const lineas = readFileSync(LOG, "utf8").split("\n").filter((l) => l.includes("Tu código es"));
const codigo = lineas.at(-1)?.match(/Tu código es (\d{6})/)?.[1];
revisar("HU1 código de recuperación generado (consola del servidor)", Boolean(codigo));
r = await llamar("POST", "/auth/restablecer", { cuerpo: { correo: correoNuevo, codigo: "000000", nueva: "Otra4567" } });
revisar("HU1 restablecer con código malo -> 400", r.status === 400 && r.datos.errores.codigo, JSON.stringify(r));
r = await llamar("POST", "/auth/restablecer", { cuerpo: { correo: correoNuevo, codigo, nueva: "Otra4567" } });
revisar("HU1 restablecer con código correcto -> 204", r.status === 204, JSON.stringify(r));
revisar("HU1 login tras restablecer", Boolean(await login(correoNuevo, "Otra4567")));
r = await llamar("POST", "/auth/restablecer", { cuerpo: { correo: correoNuevo, codigo, nueva: "Otra9999" } });
revisar("HU1 el código no se puede reutilizar -> 400", r.status === 400, JSON.stringify(r));
} else {
  console.log("(sin LOG_API: se omiten las pruebas del código de recuperación)");
}
r = await llamar("GET", "/carreras");
revisar("HU1 GET /carreras", r.status === 200 && r.datos.carreras.length === 7 && r.datos.ciclos.length === 10, JSON.stringify(r));

// ---------------- HU-2 ----------------
const tEnc = await login("jramirez@ulima.edu.pe");
const tDiego = await login("diego.salazar@ulima.edu.pe");
const tSeba = await login("sebastian.loayza@ulima.edu.pe");
const tVale = await login("valeria.chavez@ulima.edu.pe");
revisar("Logins de prueba (encargado y estudiantes)", tEnc && tDiego && tSeba && tVale);

r = await llamar("GET", "/espacios");
const e1 = r.datos?.espacios?.find((e) => e.id_espacio === 1);
revisar("HU2 GET /espacios -> 12 con sede, tipo y horario ordenado", r.status === 200 && r.datos.espacios.length === 12 && typeof e1.sede === "string" && e1.horario[0].dia_semana === "LUNES" && r.datos.catalogos.sedes.length === 1, JSON.stringify(r).slice(0, 300));
r = await llamar("GET", "/espacios/conteo-reservas");
revisar("HU2 conteo de reservas", r.status === 200 && r.datos.totales["1"] > 0 && typeof r.datos.vigentes === "object", JSON.stringify(r));

const datosEspacio = { codigo: "Q-901", nombre: "Sala de prueba del API", id_sede: 1, id_tipo_espacio: 1, pabellon: "Pabellón Q", piso: 3, aforo: 6, descripcion: "Creada por la prueba", fotos: ["https://ejemplo.com/foto1.jpg"] };
r = await llamar("POST", "/espacios", { token: tCamila, cuerpo: datosEspacio });
revisar("HU2 crear espacio como estudiante -> 403", r.status === 403, JSON.stringify(r));
r = await llamar("POST", "/espacios", { cuerpo: datosEspacio });
revisar("HU2 crear espacio sin sesión -> 401", r.status === 401, JSON.stringify(r));
r = await llamar("POST", "/espacios", { token: tEnc, cuerpo: { ...datosEspacio, codigo: "E-901", aforo: 0, fotos: ["ftp://x"] } });
revisar("HU2 crear inválido -> 400 (prefijo, aforo, fotos)", r.status === 400 && r.datos.errores.codigo && r.datos.errores.aforo && r.datos.errores.fotos, JSON.stringify(r));
r = await llamar("POST", "/espacios", { token: tEnc, cuerpo: datosEspacio });
revisar("HU2 crear espacio -> 201 con horario por defecto", r.status === 201 && r.datos.horario.length === 7 && r.datos.fotos.length === 1 && r.datos.estado === "DISPONIBLE", JSON.stringify(r));
const idNuevo = r.datos?.id_espacio;
r = await llamar("POST", "/espacios", { token: tEnc, cuerpo: datosEspacio });
revisar("HU2 código repetido en la sede -> 400", r.status === 400 && r.datos.errores.codigo, JSON.stringify(r));
r = await llamar("PUT", `/espacios/${idNuevo}`, { token: tEnc, cuerpo: { ...datosEspacio, nombre: "Sala de prueba editada", fotos: ["https://ejemplo.com/a.jpg", "https://ejemplo.com/b.jpg"] } });
revisar("HU2 editar datos generales", r.status === 200 && r.datos.nombre === "Sala de prueba editada" && r.datos.fotos.length === 2 && r.datos.fotos[1].orden === 2, JSON.stringify(r));
r = await llamar("PUT", `/espacios/${idNuevo}/equipamiento`, { token: tEnc, cuerpo: [{ nombre: "proyector", cantidad: 1 }, { nombre: "Pizarra digital", cantidad: 2 }] });
revisar("HU2 equipamiento (reusa 'Proyector' y crea uno nuevo)", r.status === 200 && r.datos.espacio.equipamiento.length === 2 && r.datos.catalogos.equipamientos.some((e) => e.nombre === "Pizarra digital") && r.datos.catalogos.equipamientos.filter((e) => e.nombre.toLowerCase() === "proyector").length === 1, JSON.stringify(r).slice(0, 300));
r = await llamar("PUT", `/espacios/${idNuevo}/equipamiento`, { token: tEnc, cuerpo: [{ nombre: "Sillas", cantidad: 1 }, { nombre: "sillas", cantidad: 2 }] });
revisar("HU2 equipamiento repetido -> 400 por fila", r.status === 400 && r.datos.errores["1"], JSON.stringify(r));
const horario = ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES", "SABADO", "DOMINGO"].map((d) => ({ dia_semana: d, activo: d !== "DOMINGO", hora_apertura: "09:00", hora_cierre: "13:00", duracion_bloque: 60 }));
r = await llamar("PUT", `/espacios/${idNuevo}/horario`, { token: tEnc, cuerpo: horario.map((f) => (f.dia_semana === "LUNES" ? { ...f, hora_cierre: "08:00" } : f)) });
revisar("HU2 horario inválido -> 400 en el día", r.status === 400 && r.datos.errores.LUNES, JSON.stringify(r));
r = await llamar("PUT", `/espacios/${idNuevo}/horario`, { token: tEnc, cuerpo: horario });
revisar("HU2 horario válido", r.status === 200 && r.datos.horario.find((h) => h.dia_semana === "LUNES").hora_cierre === "13:00" && r.datos.horario.find((h) => h.dia_semana === "DOMINGO").activo === false, JSON.stringify(r).slice(0, 300));
r = await llamar("PATCH", `/espacios/${idNuevo}/estado`, { token: tEnc, cuerpo: { estado: "DISPONIBLE" } });
revisar("HU2 transición no permitida -> 409", r.status === 409, JSON.stringify(r));
r = await llamar("PATCH", `/espacios/${idNuevo}/estado`, { token: tEnc, cuerpo: { estado: "MANTENIMIENTO", motivo: "x" } });
revisar("HU2 mantenimiento sin motivo -> 400", r.status === 400 && r.datos.errores.motivo, JSON.stringify(r));
r = await llamar("PATCH", `/espacios/${idNuevo}/estado`, { token: tEnc, cuerpo: { estado: "MANTENIMIENTO", motivo: "Cambio de luminarias" } });
revisar("HU2 pasar a mantenimiento", r.status === 200 && r.datos.espacio.estado === "MANTENIMIENTO" && r.datos.canceladas === 0, JSON.stringify(r).slice(0, 200));
r = await llamar("DELETE", `/espacios/${idNuevo}`, { token: tEnc });
revisar("HU2 eliminar espacio sin reservas -> 204", r.status === 204, JSON.stringify(r));
r = await llamar("DELETE", "/espacios/1", { token: tEnc });
revisar("HU2 eliminar espacio con reservas -> 409", r.status === 409, JSON.stringify(r));
r = await llamar("PUT", "/espacios/9999", { token: tEnc, cuerpo: datosEspacio });
revisar("HU2 espacio inexistente -> 404", r.status === 404, JSON.stringify(r));

// ---------------- HU-3 ----------------
r = await llamar("GET", "/catalogos");
revisar("HU3 catálogos", r.status === 200 && r.datos.tiposEspacio.length === 5 && r.datos.equipamientos.length >= 9, JSON.stringify(r).slice(0, 200));
r = await llamar("GET", "/disponibilidad/buscar");
revisar("HU3 buscar sin filtros (pública)", r.status === 200 && Array.isArray(r.datos) && r.datos.every((e) => e.estado === "DISPONIBLE"), JSON.stringify(r).slice(0, 200));
r = await llamar("GET", "/disponibilidad/buscar", { query: { fecha: "2026-12-01", tipos: "1", aforoMin: "4", orden: "aforo", desde: "10:00", hasta: "14:00" } });
revisar("HU3 buscar con filtros", r.status === 200 && r.datos.every((e) => e.id_tipo_espacio === 1 && e.aforo >= 4) && r.datos.every((e) => e.proximoLibre === null || (e.proximoLibre >= "10:00" && e.proximoLibre < "14:00")), JSON.stringify(r).slice(0, 300));
r = await llamar("GET", "/disponibilidad/buscar", { query: { fecha: "2026-13-45" } });
revisar("HU3 fecha inválida -> 400", r.status === 400 && r.datos.errores.fecha, JSON.stringify(r));
r = await llamar("GET", "/espacios/1/disponibilidad", { query: { semana: "2026-12-02" } });
revisar("HU3 semana sin sesión -> 401", r.status === 401, JSON.stringify(r));
r = await llamar("GET", "/espacios/1/disponibilidad", { token: tCamila, query: { semana: "2026-12-02" } });
const semana = r.datos;
revisar("HU3 semana (empieza lunes, celdas y resumen)", r.status === 200 && semana.dias[0] === "2026-11-30" && semana.horas.length > 0 && Object.keys(semana.celdas).length === semana.dias.length * semana.horas.length, JSON.stringify(r).slice(0, 300));
r = await llamar("GET", "/espacios/1/similares", { query: { semana: "2026-11-30" } });
revisar("HU3 similares (máx 3, mismo tipo)", r.status === 200 && r.datos.length <= 3 && r.datos.every((e) => e.id_espacio !== 1 && e.bloquesLibres > 0), JSON.stringify(r).slice(0, 200));
r = await llamar("GET", "/espacios/1/libres-hoy");
revisar("HU3 libres hoy", r.status === 200 && Number.isInteger(r.datos.libres), JSON.stringify(r));

// ---------------- HU-4 ----------------
r = await llamar("GET", "/reservas/resumen-semanal", { token: tDiego, query: { fecha: "2026-12-02" } });
revisar("HU4 resumen semanal Diego (8 h la próxima semana)", r.status === 200 && r.datos.lunes === "2026-11-30" && r.datos.horasUsadas === 8 && r.datos.horasRestantes === 0, JSON.stringify(r));
r = await llamar("GET", "/reservas/mias", { token: tCamila });
const mias = r.datos;
revisar("HU4 mis reservas Camila (6, ordenadas, con estado visible)", r.status === 200 && mias.length === 6 && mias.every((m, i) => i === 0 || `${mias[i - 1].fecha} ${mias[i - 1].hora_inicio}` <= `${m.fecha} ${m.hora_inicio}`) && mias.some((m) => m.estado === "FINALIZADA" || m.estado === "CANCELADA"), JSON.stringify(r).slice(0, 300));
r = await llamar("GET", `/reservas/${mias[0].codigo}`, { token: tCamila });
revisar("HU4 detalle de una reserva propia", r.status === 200 && r.datos.codigo === mias[0].codigo && r.datos.espacio.codigo, JSON.stringify(r).slice(0, 200));
r = await llamar("GET", `/reservas/${mias[0].codigo}`, { token: tDiego });
revisar("HU4 reserva ajena -> 404", r.status === 404, JSON.stringify(r));
r = await llamar("GET", "/usuarios/buscar", { token: tCamila, query: { correo: "diego.salazar@ulima.edu.pe" } });
revisar("HU4 buscar invitado registrado", r.status === 200 && r.datos.nombre === "Diego Salazar Mendoza", JSON.stringify(r));
r = await llamar("GET", "/usuarios/buscar", { token: tCamila, query: { correo: "maria.lopez7@ulima.edu.pe" } });
revisar("HU4 buscar invitado no registrado (nombre armado)", r.status === 200 && r.datos.nombre === "Maria Lopez", JSON.stringify(r));

// Un bloque libre de la semana del 30/11 en el espacio 1 (mismo tipo de celda que ve el estudiante).
const libres = Object.values(semana.celdas).filter((c) => c.estado === "LIBRE" && c.fecha >= "2026-12-01");
const objetivo = libres[0];
const otro = libres.find((c) => c.fecha !== objetivo.fecha);
r = await llamar("GET", "/reservas/evaluar", { token: tDiego, query: { espacio: 1, fecha: objetivo.fecha, hora_inicio: objetivo.hora_inicio, hora_fin: objetivo.hora_fin } });
revisar("HU4 evaluar: Diego supera el tope", r.status === 200 && r.datos.superaTope === true, JSON.stringify(r));
r = await llamar("GET", "/reservas/evaluar", { token: tEnc, query: { espacio: 1, fecha: objetivo.fecha, hora_inicio: objetivo.hora_inicio, hora_fin: objetivo.hora_fin } });
revisar("HU4 evaluar como encargado -> 403", r.status === 403, JSON.stringify(r));

const pedido = { id_espacio: 1, fecha: objetivo.fecha, hora_inicio: objetivo.hora_inicio, motivo: "Prueba del API", numero_asistentes: 3, invitados: [{ nombre: "Diego Salazar Mendoza", correo: "diego.salazar@ulima.edu.pe" }] };
r = await llamar("POST", "/reservas", { token: tCamila, cuerpo: { ...pedido, numero_asistentes: 99 } });
revisar("HU4 más asistentes que aforo -> 400", r.status === 400 && r.datos.errores.numero_asistentes, JSON.stringify(r));
r = await llamar("POST", "/reservas", { token: tCamila, cuerpo: { ...pedido, invitados: [{ nombre: "Yo", correo: "camila.rojas@ulima.edu.pe" }] } });
revisar("HU4 invitarse a uno mismo -> 400", r.status === 400 && r.datos.errores.invitados, JSON.stringify(r));
r = await llamar("POST", "/reservas", { token: tCamila, cuerpo: { ...pedido, hora_inicio: "03:00" } });
revisar("HU4 bloque fuera del horario -> 400", r.status === 400, JSON.stringify(r));
r = await llamar("POST", "/reservas", { token: tCamila, cuerpo: { ...pedido, fecha: "2026-11-20" } });
revisar("HU4 bloque pasado -> 400", r.status === 400, JSON.stringify(r));
r = await llamar("POST", "/reservas", { token: tEnc, cuerpo: pedido });
revisar("HU4 encargado no reserva -> 403", r.status === 403, JSON.stringify(r));
r = await llamar("POST", "/reservas", { token: tCamila, cuerpo: pedido });
const creada = r.datos;
revisar("HU4 crear reserva -> 201 (código RSV, invitado, CONFIRMADA)", r.status === 201 && /^RSV-2026-\d{4}$/.test(creada.codigo) && creada.estado === "CONFIRMADA" && creada.invitados.length === 1 && creada.cancelable === true, JSON.stringify(r));
r = await llamar("POST", "/reservas", { token: tSeba, cuerpo: { ...pedido, invitados: [] } });
revisar("HU4 mismo bloque por otra persona -> 409 OCUPADO", r.status === 409 && r.datos.errores.tipo === "OCUPADO", JSON.stringify(r));
// Mismo horario en otro espacio -> solapamiento para Camila.
const r2 = await llamar("GET", "/espacios/2/disponibilidad", { token: tCamila, query: { semana: objetivo.fecha } });
const mismoHorario = r2.datos.celdas[`${objetivo.fecha}|${objetivo.hora_inicio}`];
if (mismoHorario?.estado === "LIBRE") {
  r = await llamar("POST", "/reservas", { token: tCamila, cuerpo: { ...pedido, id_espacio: 2, invitados: [], numero_asistentes: 1 } });
  revisar("HU4 cruce con otra reserva propia -> 409 SOLAPAMIENTO", r.status === 409 && r.datos.errores.tipo === "SOLAPAMIENTO", JSON.stringify(r));
} else {
  revisar("HU4 cruce con otra reserva propia (sin celda libre para probar)", true);
}
r = await llamar("POST", "/reservas", { token: tDiego, cuerpo: { ...pedido, fecha: otro.fecha, hora_inicio: otro.hora_inicio, invitados: [] } });
revisar("HU4 Diego supera el tope -> 409 TOPE", r.status === 409 && r.datos.errores.tipo === "TOPE", JSON.stringify(r));
r = await llamar("GET", "/espacios/1/disponibilidad", { token: tCamila, query: { semana: objetivo.fecha } });
revisar("HU3 la nueva reserva aparece como MIA", r.datos.celdas[`${objetivo.fecha}|${objetivo.hora_inicio}`].estado === "MIA");
r = await llamar("GET", "/espacios/1/disponibilidad", { token: tSeba, query: { semana: objetivo.fecha } });
revisar("HU3 y como OCUPADO para otro estudiante", r.datos.celdas[`${objetivo.fecha}|${objetivo.hora_inicio}`].estado === "OCUPADO");
r = await llamar("PATCH", `/reservas/${creada.codigo}/cancelar`, { token: tDiego, cuerpo: {} });
revisar("HU4 cancelar reserva ajena -> 404", r.status === 404, JSON.stringify(r));
r = await llamar("PATCH", `/reservas/${creada.codigo}/cancelar`, { token: tCamila, cuerpo: { motivo: "Ya no podemos ir" } });
revisar("HU4 cancelar -> CANCELADA con motivo", r.status === 200 && r.datos.estado === "CANCELADA" && r.datos.motivo_cancelacion.includes("Ya no podemos ir"), JSON.stringify(r));
r = await llamar("PATCH", `/reservas/${creada.codigo}/cancelar`, { token: tCamila, cuerpo: {} });
revisar("HU4 cancelar dos veces -> 409", r.status === 409, JSON.stringify(r));
r = await llamar("POST", "/reservas", { token: tSeba, cuerpo: { ...pedido, invitados: [], numero_asistentes: 1 } });
revisar("HU4 el bloque cancelado se puede volver a reservar (reusa el bloque)", r.status === 201, JSON.stringify(r));
const deSeba = r.datos;

// Dos reservas simultáneas del mismo bloque: solo una debe ganar.
const libre2 = Object.values((await llamar("GET", "/espacios/3/disponibilidad", { token: tNuevo, query: { semana: "2026-12-07" } })).datos.celdas).find((c) => c.estado === "LIBRE");
const carrera = await Promise.all([
  llamar("POST", "/reservas", { token: tNuevo, cuerpo: { id_espacio: 3, fecha: libre2.fecha, hora_inicio: libre2.hora_inicio, motivo: "Carrera A", numero_asistentes: 1 } }),
  llamar("POST", "/reservas", { token: tSeba, cuerpo: { id_espacio: 3, fecha: libre2.fecha, hora_inicio: libre2.hora_inicio, motivo: "Carrera B", numero_asistentes: 1 } }),
]);
const estados = carrera.map((x) => x.status).sort();
revisar("HU4 reservas simultáneas: una 201 y otra 409 OCUPADO", estados[0] === 201 && estados[1] === 409 && carrera.find((x) => x.status === 409).datos.errores.tipo === "OCUPADO", JSON.stringify(carrera));

// HU-2 + HU-4: mantenimiento cancela reservas vigentes.
r = await llamar("GET", "/espacios/1/reservas-vigentes", { token: tEnc });
const vigentes = r.datos;
revisar("HU4 reservas vigentes del espacio (encargado)", r.status === 200 && vigentes.length > 0 && vigentes.some((v) => v.codigo === deSeba.codigo), JSON.stringify(r).slice(0, 200));
r = await llamar("GET", "/espacios/1/reservas-vigentes", { token: tCamila });
revisar("HU4 reservas vigentes como estudiante -> 403", r.status === 403, JSON.stringify(r));
r = await llamar("PATCH", "/espacios/1/estado", { token: tEnc, cuerpo: { estado: "MANTENIMIENTO", motivo: "Fuga de agua en el techo" } });
revisar("HU2+HU4 mantenimiento cancela las vigentes", r.status === 200 && r.datos.canceladas === vigentes.length, JSON.stringify(r).slice(0, 200));
r = await llamar("GET", `/reservas/${deSeba.codigo}`, { token: tSeba });
revisar("HU4 la reserva afectada queda CANCELADA con el motivo del encargado", r.datos.estado === "CANCELADA" && r.datos.motivo_cancelacion === "Cancelada por el encargado: Fuga de agua en el techo", JSON.stringify(r));
r = await llamar("POST", "/reservas", { token: tSeba, cuerpo: { ...pedido, invitados: [], numero_asistentes: 1 } });
revisar("HU4 no se reserva un espacio en mantenimiento -> 409", r.status === 409, JSON.stringify(r));
r = await llamar("GET", "/espacios/1/disponibilidad", { token: tSeba, query: { semana: objetivo.fecha } });
revisar("HU3 espacio en mantenimiento: sin celdas libres", r.status === 200 && r.datos.resumen.libres === 0, JSON.stringify(r).slice(0, 200));
r = await llamar("PATCH", "/espacios/1/estado", { token: tEnc, cuerpo: { estado: "DISPONIBLE" } });
revisar("HU2 volver a disponible", r.status === 200 && r.datos.espacio.estado === "DISPONIBLE", JSON.stringify(r).slice(0, 200));

const fallas = resultados.filter((x) => !x.ok);
for (const x of resultados) console.log(`${x.ok ? "OK  " : "FALLA"} ${x.nombre}${x.ok ? "" : ` -> ${x.detalle}`}`);
console.log(`\n${resultados.length - fallas.length} de ${resultados.length} pruebas pasaron.`);
process.exitCode = fallas.length ? 1 : 0;

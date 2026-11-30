// HU-1 · Cuentas y acceso: reglas de login, registro, perfil y contraseñas.
// Mismas validaciones y mensajes que frontend/src/features/acceso/servicios/authService.js.
import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import {
  CARRERAS,
  CICLOS,
  LIMITE_NOMBRES,
  MINUTOS_CODIGO_RECUPERACION,
  REGLA_CONTRASENA,
  ROLES,
  esContrasenaValida,
  esCorreoUlima,
  normalizarCorreo,
} from "../../constantes/reglas.js";
import { enviarCorreo } from "../../utils/correo.js";
import { errorConflicto, errorNoAutorizado, errorNoEncontrado, errorValidacion } from "../../utils/errores.js";
import { firmarToken } from "../../utils/jwt.js";
import * as repositorio from "./auth.repositorio.js";

const VUELTAS_BCRYPT = 10;

// Lo que se devuelve de un usuario: nunca la contraseña ni el código de recuperación.
export function vistaUsuario(usuario) {
  // eslint-disable-next-line no-unused-vars
  const { contrasena, codigo_recuperacion, recuperacion_expira, ...publico } = usuario;
  return publico;
}

const texto = (valor) => String(valor ?? "").trim();

function validarDatosPersonales(datos) {
  const errores = {};
  if (!texto(datos.nombres)) errores.nombres = "Ingresa tus nombres.";
  else if (texto(datos.nombres).length > LIMITE_NOMBRES) errores.nombres = `Máximo ${LIMITE_NOMBRES} caracteres.`;
  if (!texto(datos.apellidos)) errores.apellidos = "Ingresa tus apellidos.";
  else if (texto(datos.apellidos).length > LIMITE_NOMBRES) errores.apellidos = `Máximo ${LIMITE_NOMBRES} caracteres.`;
  return errores;
}

function validarDatosAcademicos(datos, errores) {
  if (!CARRERAS.includes(datos.carrera)) errores.carrera = "Elige tu carrera.";
  if (!CICLOS.includes(datos.ciclo)) errores.ciclo = "Elige tu ciclo.";
}

// POST /auth/login
export async function iniciarSesion({ correo, contrasena }) {
  if (!texto(correo) || !contrasena) {
    throw errorValidacion({
      ...(!texto(correo) && { correo: "Ingresa tu correo institucional." }),
      ...(!contrasena && { contrasena: "Ingresa tu contraseña." }),
    });
  }
  const usuario = await repositorio.buscarPorCorreo(normalizarCorreo(correo));
  const coincide = usuario && (await bcrypt.compare(String(contrasena), usuario.contrasena));
  if (!coincide) throw errorNoAutorizado("Correo o contraseña incorrectos.");
  if (usuario.estado !== "ACTIVO") throw errorNoAutorizado("Tu cuenta no está activa.");
  return { usuario: vistaUsuario(usuario), token: firmarToken(usuario) };
}

// POST /auth/registro
export async function registrarUsuario(datos) {
  const rol = datos.rol === ROLES.ENCARGADO ? ROLES.ENCARGADO : ROLES.ESTUDIANTE;
  const correo = normalizarCorreo(datos.correo);

  const errores = validarDatosPersonales(datos);
  if (!esCorreoUlima(correo)) errores.correo = "El correo debe terminar en @ulima.edu.pe.";
  if (!esContrasenaValida(datos.contrasena)) errores.contrasena = REGLA_CONTRASENA;
  if (rol === ROLES.ESTUDIANTE) validarDatosAcademicos(datos, errores);
  else if (!Number.isInteger(Number(datos.id_sede)) || !(await repositorio.existeSede(Number(datos.id_sede)))) {
    errores.id_sede = "Elige la sede asignada.";
  }
  if (Object.keys(errores).length) throw errorValidacion(errores);

  if (await repositorio.buscarPorCorreo(correo)) {
    const mensaje = "Ya existe una cuenta con este correo.";
    throw errorConflicto(mensaje, { correo: mensaje });
  }

  const nuevo = await repositorio.crear({
    nombres: texto(datos.nombres),
    apellidos: texto(datos.apellidos),
    correo,
    contrasena: await bcrypt.hash(datos.contrasena, VUELTAS_BCRYPT),
    rol,
    carrera: rol === ROLES.ESTUDIANTE ? datos.carrera : null,
    ciclo: rol === ROLES.ESTUDIANTE ? datos.ciclo : null,
    id_sede: rol === ROLES.ENCARGADO ? Number(datos.id_sede) : null,
  });
  return vistaUsuario(nuevo);
}

async function buscarCuenta(idUsuario) {
  const usuario = await repositorio.buscarPorId(idUsuario);
  if (!usuario) throw errorNoEncontrado("La cuenta no existe.");
  return usuario;
}

// PUT /usuarios/me
export async function actualizarPerfil(idUsuario, datos) {
  const usuario = await buscarCuenta(idUsuario);
  const errores = validarDatosPersonales(datos);
  if (usuario.rol === ROLES.ESTUDIANTE) validarDatosAcademicos(datos, errores);
  if (Object.keys(errores).length) throw errorValidacion(errores);

  const actualizado = await repositorio.actualizar(idUsuario, {
    nombres: texto(datos.nombres),
    apellidos: texto(datos.apellidos),
    ...(usuario.rol === ROLES.ESTUDIANTE && { carrera: datos.carrera, ciclo: datos.ciclo }),
  });
  return vistaUsuario(actualizado);
}

// PUT /usuarios/me/contrasena
export async function cambiarContrasena(idUsuario, { actual, nueva }) {
  const usuario = await buscarCuenta(idUsuario);
  if (!actual || !(await bcrypt.compare(String(actual), usuario.contrasena))) {
    throw errorValidacion({ actual: "La contraseña actual no es correcta." });
  }
  if (!esContrasenaValida(nueva)) throw errorValidacion({ nueva: REGLA_CONTRASENA });
  await repositorio.actualizar(idUsuario, { contrasena: await bcrypt.hash(nueva, VUELTAS_BCRYPT) });
}

// POST /auth/recuperar
// Siempre responde lo mismo, exista o no la cuenta, para no revelar qué correos están registrados.
export async function solicitarRecuperacion({ correo }) {
  const limpio = normalizarCorreo(correo);
  if (!esCorreoUlima(limpio)) throw errorValidacion({ correo: "Ingresa un correo institucional @ulima.edu.pe." });

  const usuario = await repositorio.buscarPorCorreo(limpio);
  if (usuario?.estado === "ACTIVO") {
    const codigo = String(randomInt(0, 1_000_000)).padStart(6, "0");
    await repositorio.actualizar(usuario.id_usuario, {
      codigo_recuperacion: await bcrypt.hash(codigo, VUELTAS_BCRYPT),
      recuperacion_expira: new Date(Date.now() + MINUTOS_CODIGO_RECUPERACION * 60_000),
    });
    await enviarCorreo({
      para: limpio,
      asunto: "Tu código para restablecer la contraseña de ReservaUL",
      texto: `Hola ${usuario.nombres}:\n\nTu código es ${codigo}. Vence en ${MINUTOS_CODIGO_RECUPERACION} minutos.\n\nSi no pediste cambiar tu contraseña, ignora este correo.`,
    });
  }
  return { mensaje: "Si el correo está registrado, te enviamos un código para restablecer la contraseña." };
}

// POST /auth/restablecer
export async function restablecerContrasena({ correo, codigo, nueva }) {
  if (!esContrasenaValida(nueva)) throw errorValidacion({ nueva: REGLA_CONTRASENA });
  const invalido = errorValidacion({ codigo: "El código no es válido o ya venció." });
  if (!/^\d{6}$/.test(texto(codigo))) throw invalido;

  const usuario = await repositorio.buscarPorCorreo(normalizarCorreo(correo));
  const vigente = usuario?.codigo_recuperacion && usuario.recuperacion_expira > new Date();
  if (!vigente || !(await bcrypt.compare(texto(codigo), usuario.codigo_recuperacion))) throw invalido;

  await repositorio.actualizar(usuario.id_usuario, {
    contrasena: await bcrypt.hash(nueva, VUELTAS_BCRYPT),
    codigo_recuperacion: null,
    recuperacion_expira: null,
  });
}

// GET /carreras
export const listarOpcionesAcademicas = () => ({ carreras: CARRERAS, ciclos: CICLOS });

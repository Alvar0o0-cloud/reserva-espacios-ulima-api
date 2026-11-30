// HU-1 · Controlador de cuentas: lee la petición y responde. El id del usuario sale del token (req.usuario).
import * as servicio from "./auth.servicio.js";

// POST /auth/login  { correo, contrasena } -> { usuario, token }
export async function iniciarSesion(req, res) {
  res.json(await servicio.iniciarSesion(req.body ?? {}));
}

// POST /auth/registro -> 201 usuario
export async function registrar(req, res) {
  res.status(201).json(await servicio.registrarUsuario(req.body ?? {}));
}

// POST /auth/recuperar  { correo } -> { mensaje }
export async function solicitarRecuperacion(req, res) {
  res.json(await servicio.solicitarRecuperacion(req.body ?? {}));
}

// POST /auth/restablecer  { correo, codigo, nueva } -> 204
export async function restablecer(req, res) {
  await servicio.restablecerContrasena(req.body ?? {});
  res.status(204).end();
}

// PUT /usuarios/me  { nombres, apellidos, carrera, ciclo } -> usuario
export async function actualizarPerfil(req, res) {
  res.json(await servicio.actualizarPerfil(req.usuario.id_usuario, req.body ?? {}));
}

// PUT /usuarios/me/contrasena  { actual, nueva } -> 204
export async function cambiarContrasena(req, res) {
  await servicio.cambiarContrasena(req.usuario.id_usuario, req.body ?? {});
  res.status(204).end();
}

// GET /carreras -> { carreras, ciclos }
export function listarCarreras(req, res) {
  res.json(servicio.listarOpcionesAcademicas());
}

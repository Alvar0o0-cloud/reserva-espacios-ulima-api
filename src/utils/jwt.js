// Tokens de sesión (HU-1). El token lleva solo lo necesario para autorizar: id y rol.
import jwt from "jsonwebtoken";
import { config } from "../config/env.js";

export const firmarToken = (usuario) =>
  jwt.sign({ id_usuario: usuario.id_usuario, rol: usuario.rol }, config.jwtSecreto, { expiresIn: config.jwtExpira });

// Devuelve { id_usuario, rol } o lanza si el token es inválido o venció.
export function verificarToken(token) {
  const { id_usuario, rol } = jwt.verify(token, config.jwtSecreto);
  return { id_usuario, rol };
}

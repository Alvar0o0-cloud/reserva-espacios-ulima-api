// Sesión y permisos (HU-1). Uso en las rutas:
//   rutas.get("/reservas/mias", autenticar, controlador.listarMias);
//   rutas.post("/espacios", autenticar, exigirRol("ENCARGADO"), controlador.crear);
import { errorNoAutorizado, errorProhibido } from "../utils/errores.js";
import { verificarToken } from "../utils/jwt.js";

// Exige "Authorization: Bearer <token>" válido y deja req.usuario = { id_usuario, rol }.
export function autenticar(req, res, next) {
  const [tipo, token] = (req.headers.authorization ?? "").split(" ");
  if (tipo !== "Bearer" || !token) return next(errorNoAutorizado());
  try {
    req.usuario = verificarToken(token);
    next();
  } catch {
    next(errorNoAutorizado("Tu sesión venció. Vuelve a iniciar sesión."));
  }
}

// Debe ir después de autenticar. Responde 403 si el rol no está permitido.
export const exigirRol =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.usuario?.rol) ? next() : next(errorProhibido());

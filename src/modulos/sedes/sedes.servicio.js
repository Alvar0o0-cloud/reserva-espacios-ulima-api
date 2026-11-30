// Capa 3 · Servicio: reglas del negocio y validaciones. Lanza ErrorApi cuando algo no se cumple.
// No conoce req ni res, y no usa Prisma directamente (para eso está el repositorio).
import { errorNoEncontrado } from "../../utils/errores.js";
import * as repositorio from "./sedes.repositorio.js";

export function listarSedes() {
  return repositorio.listar();
}

export async function obtenerSede(idSede) {
  const sede = await repositorio.buscarPorId(idSede);
  if (!sede) throw errorNoEncontrado("La sede no existe.");
  return sede;
}

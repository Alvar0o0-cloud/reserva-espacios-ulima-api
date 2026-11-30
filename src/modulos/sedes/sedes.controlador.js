// Capa 2 · Controlador: lee la petición (params, query, body, req.usuario), llama al
// servicio y responde con el código HTTP. Sin reglas de negocio y sin Prisma.
// Express 5 manda los errores al middleware de errores: no hace falta try/catch.
import { enteroPositivo } from "../../utils/errores.js";
import * as servicio from "./sedes.servicio.js";

// GET /sedes
export async function listar(req, res) {
  res.json(await servicio.listarSedes());
}

// GET /sedes/:id
export async function obtener(req, res) {
  const idSede = enteroPositivo(req.params.id);
  res.json(await servicio.obtenerSede(idSede));
}

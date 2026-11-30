// HU-2 · Controlador del catálogo.
import { enteroPositivo } from "../../utils/errores.js";
import * as servicio from "./espacios.servicio.js";

// Acepta el arreglo directo o envuelto ({ equipamiento: [...] } / { horario: [...] }).
const lista = (cuerpo, clave) => (Array.isArray(cuerpo) ? cuerpo : cuerpo?.[clave]);

// GET /espacios
export async function listar(req, res) {
  res.json(await servicio.cargarCatalogo());
}

// GET /espacios/conteo-reservas
export async function contarReservas(req, res) {
  res.json(await servicio.contarReservas());
}

// POST /espacios -> 201
export async function crear(req, res) {
  res.status(201).json(await servicio.crearEspacio(req.body ?? {}));
}

// PUT /espacios/:id
export async function actualizar(req, res) {
  res.json(await servicio.actualizarDatosGenerales(enteroPositivo(req.params.id), req.body ?? {}));
}

// PUT /espacios/:id/equipamiento
export async function actualizarEquipamiento(req, res) {
  res.json(await servicio.actualizarEquipamiento(enteroPositivo(req.params.id), lista(req.body, "equipamiento")));
}

// PUT /espacios/:id/horario
export async function actualizarHorario(req, res) {
  res.json(await servicio.actualizarHorario(enteroPositivo(req.params.id), lista(req.body, "horario")));
}

// PATCH /espacios/:id/estado
export async function cambiarEstado(req, res) {
  res.json(await servicio.cambiarEstadoEspacio(enteroPositivo(req.params.id), req.body ?? {}));
}

// DELETE /espacios/:id -> 204
export async function eliminar(req, res) {
  await servicio.eliminarEspacio(enteroPositivo(req.params.id));
  res.status(204).end();
}

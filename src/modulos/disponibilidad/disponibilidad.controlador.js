// HU-3 · Controlador de disponibilidad.
import { enteroPositivo } from "../../utils/errores.js";
import * as servicio from "./disponibilidad.servicio.js";

// GET /catalogos
export async function catalogos(req, res) {
  res.json(await servicio.obtenerCatalogos());
}

// GET /disponibilidad/buscar?sede&tipos&aforoMin&equipamiento&fecha&desde&hasta&orden
export async function buscar(req, res) {
  res.json(await servicio.buscarEspacios(req.query));
}

// GET /espacios/:id/disponibilidad?semana=AAAA-MM-DD  (con sesión: marca "Mi reserva")
export async function semana(req, res) {
  res.json(await servicio.obtenerSemana(enteroPositivo(req.params.id), req.query.semana, req.usuario.id_usuario));
}

// GET /espacios/:id/similares?semana=AAAA-MM-DD
export async function similares(req, res) {
  res.json(await servicio.espaciosSimilares(enteroPositivo(req.params.id), req.query.semana));
}

// GET /espacios/:id/libres-hoy -> { libres }
export async function libresHoy(req, res) {
  res.json({ libres: await servicio.bloquesLibresHoy(enteroPositivo(req.params.id)) });
}

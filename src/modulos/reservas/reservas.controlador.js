// HU-4 · Controlador de reservas. El usuario siempre sale del token (req.usuario).
import { enteroPositivo } from "../../utils/errores.js";
import * as servicio from "./reservas.servicio.js";

// GET /reservas/resumen-semanal?fecha=AAAA-MM-DD
export async function resumenSemanal(req, res) {
  res.json(await servicio.resumenSemanal(req.usuario.id_usuario, req.query.fecha));
}

// GET /reservas/mias
export async function listarMias(req, res) {
  res.json(await servicio.listarMisReservas(req.usuario.id_usuario));
}

// GET /reservas/evaluar?espacio&fecha&hora_inicio&hora_fin
export async function evaluar(req, res) {
  res.json(await servicio.evaluarBloque(req.usuario.id_usuario, req.query));
}

// GET /reservas/:codigo
export async function obtener(req, res) {
  res.json(await servicio.obtenerReserva(req.usuario.id_usuario, req.params.codigo));
}

// POST /reservas -> 201
export async function crear(req, res) {
  res.status(201).json(await servicio.crearReserva(req.usuario.id_usuario, req.body ?? {}));
}

// PATCH /reservas/:codigo/cancelar  { motivo? }
export async function cancelar(req, res) {
  res.json(await servicio.cancelarReserva(req.usuario.id_usuario, req.params.codigo, req.body?.motivo));
}

// GET /usuarios/buscar?correo=
export async function buscarPersona(req, res) {
  res.json(await servicio.buscarPersonaPorCorreo(req.query.correo));
}

// GET /espacios/:id/reservas-vigentes
export async function vigentesDeEspacio(req, res) {
  res.json(await servicio.reservasVigentesDeEspacio(enteroPositivo(req.params.id)));
}

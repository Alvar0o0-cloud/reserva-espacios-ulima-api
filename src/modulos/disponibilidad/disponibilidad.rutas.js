// HU-3 · Rutas de disponibilidad. La búsqueda es pública (la usa la portada);
// el calendario semanal pide sesión para marcar las reservas propias.
import { Router } from "express";
import { autenticar } from "../../middlewares/autenticar.js";
import * as controlador from "./disponibilidad.controlador.js";

const rutas = Router();

rutas.get("/catalogos", controlador.catalogos);
rutas.get("/disponibilidad/buscar", controlador.buscar);
rutas.get("/espacios/:id/disponibilidad", autenticar, controlador.semana);
rutas.get("/espacios/:id/similares", controlador.similares);
rutas.get("/espacios/:id/libres-hoy", controlador.libresHoy);

export default rutas;

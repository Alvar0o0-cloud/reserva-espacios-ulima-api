// Capa 1 · Rutas: URL + verbo HTTP + middlewares (sesión y rol) -> controlador.
import { Router } from "express";
import * as controlador from "./sedes.controlador.js";

const rutas = Router();

// Públicas: el registro de encargado y el selector de campus las usan sin sesión.
rutas.get("/", controlador.listar);
rutas.get("/:id", controlador.obtener);

export default rutas;

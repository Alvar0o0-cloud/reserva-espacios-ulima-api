// HU-4 · Rutas de reservas. Todas piden sesión; reservar es solo para estudiantes
// y ver las reservas vigentes de un espacio, solo para el encargado.
import { Router } from "express";
import { ROLES } from "../../constantes/reglas.js";
import { autenticar, exigirRol } from "../../middlewares/autenticar.js";
import * as controlador from "./reservas.controlador.js";

const rutas = Router();
const soloEstudiante = [autenticar, exigirRol(ROLES.ESTUDIANTE)];

// Las rutas fijas van antes de /reservas/:codigo para que "mias" no se lea como un código.
rutas.get("/reservas/resumen-semanal", autenticar, controlador.resumenSemanal);
rutas.get("/reservas/mias", autenticar, controlador.listarMias);
rutas.get("/reservas/evaluar", soloEstudiante, controlador.evaluar);
rutas.get("/reservas/:codigo", autenticar, controlador.obtener);
rutas.post("/reservas", soloEstudiante, controlador.crear);
rutas.patch("/reservas/:codigo/cancelar", autenticar, controlador.cancelar);

rutas.get("/usuarios/buscar", autenticar, controlador.buscarPersona);
rutas.get("/espacios/:id/reservas-vigentes", autenticar, exigirRol(ROLES.ENCARGADO), controlador.vigentesDeEspacio);

export default rutas;

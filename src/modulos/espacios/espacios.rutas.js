// HU-2 · Rutas del catálogo. Lectura pública; cambios solo para el encargado.
import { Router } from "express";
import { ROLES } from "../../constantes/reglas.js";
import { autenticar, exigirRol } from "../../middlewares/autenticar.js";
import * as controlador from "./espacios.controlador.js";

const rutas = Router();
const soloEncargado = [autenticar, exigirRol(ROLES.ENCARGADO)];

// El catálogo público y el listado del encargado usan los mismos datos.
rutas.get("/espacios", controlador.listar);
rutas.get("/espacios/conteo-reservas", controlador.contarReservas);

rutas.post("/espacios", soloEncargado, controlador.crear);
rutas.put("/espacios/:id", soloEncargado, controlador.actualizar);
rutas.put("/espacios/:id/equipamiento", soloEncargado, controlador.actualizarEquipamiento);
rutas.put("/espacios/:id/horario", soloEncargado, controlador.actualizarHorario);
rutas.patch("/espacios/:id/estado", soloEncargado, controlador.cambiarEstado);
rutas.delete("/espacios/:id", soloEncargado, controlador.eliminar);

export default rutas;

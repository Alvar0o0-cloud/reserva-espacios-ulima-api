// HU-1 · Rutas de cuentas y acceso.
import { Router } from "express";
import { autenticar } from "../../middlewares/autenticar.js";
import * as controlador from "./auth.controlador.js";

const rutas = Router();

rutas.post("/auth/login", controlador.iniciarSesion);
rutas.post("/auth/registro", controlador.registrar);
rutas.post("/auth/recuperar", controlador.solicitarRecuperacion);
rutas.post("/auth/restablecer", controlador.restablecer);
rutas.get("/carreras", controlador.listarCarreras);

rutas.put("/usuarios/me", autenticar, controlador.actualizarPerfil);
rutas.put("/usuarios/me/contrasena", autenticar, controlador.cambiarContrasena);

export default rutas;

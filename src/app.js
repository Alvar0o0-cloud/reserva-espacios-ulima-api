// Arma la aplicación Express: CORS, JSON, rutas de cada HU y manejo de errores.
import express from "express";
import cors from "cors";
import { config } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import { manejarErrores, rutaNoEncontrada } from "./middlewares/errores.js";
import rutasSedes from "./modulos/sedes/sedes.rutas.js";
import rutasAuth from "./modulos/auth/auth.rutas.js";
import rutasEspacios from "./modulos/espacios/espacios.rutas.js";
import rutasDisponibilidad from "./modulos/disponibilidad/disponibilidad.rutas.js";
import rutasReservas from "./modulos/reservas/reservas.rutas.js";

export const app = express();

app.use(cors({ origin: config.origenesCors }));
app.use(express.json());

// Salud del servicio y de la base (Render lo usa para saber si la app está viva).
app.get("/health", async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ estado: "ok", baseDeDatos: "ok" });
  } catch {
    res.status(503).json({ estado: "error", baseDeDatos: "sin conexión" });
  }
});

// ---------- Rutas por HU ----------
// Cada módulo declara sus rutas completas (p. ej. "/espacios/:id/disponibilidad"),
// porque HU-2, HU-3 y HU-4 comparten el prefijo /espacios.
app.use("/sedes", rutasSedes); // base común
app.use(rutasAuth); // HU-1 · /auth, /usuarios/me, /carreras
app.use(rutasEspacios); // HU-2 · /espacios
app.use(rutasDisponibilidad); // HU-3 · /catalogos, /disponibilidad, /espacios/:id/...
app.use(rutasReservas); // HU-4 · /reservas, /usuarios/buscar, /espacios/:id/reservas-vigentes

app.use(rutaNoEncontrada);
app.use(manejarErrores);

// Arma la aplicación Express: CORS, JSON, rutas de cada HU y manejo de errores.
import express from "express";
import cors from "cors";
import { config } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import { manejarErrores, rutaNoEncontrada } from "./middlewares/errores.js";
import rutasSedes from "./modulos/sedes/sedes.rutas.js";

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
// Cada HU monta aquí su módulo (una línea por módulo):
app.use("/sedes", rutasSedes); // base común (ejemplo)
// app.use("/auth", rutasAuth);                     // HU-1 · Abraham
// app.use("/usuarios", rutasUsuarios);             // HU-1 · Abraham
// app.use("/espacios", rutasEspacios);             // HU-2 · Karlo
// app.use("/", rutasDisponibilidad);               // HU-3 · Ivo (/catalogos, /disponibilidad, /espacios/:id/...)
// app.use("/reservas", rutasReservas);             // HU-4 · Alvaro

app.use(rutaNoEncontrada);
app.use(manejarErrores);

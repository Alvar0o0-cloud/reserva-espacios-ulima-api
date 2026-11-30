// Configuración de CORS (patrón visto en clase): qué sitios, métodos y cabeceras
// puede usar el navegador para llamar al API.
// Los orígenes vienen de CORS_ORIGINS en .env, separados por comas
// (env.js los recorta y quita la barra final).
import { config } from "./env.js";

export const corsOptions = {
  origin: config.origenesCors,
  // PATCH es necesario: lo usan PATCH /espacios/:id/estado y PATCH /reservas/:codigo/cancelar.
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

// Punto de entrada: levanta el servidor. En Render, PORT lo define la plataforma.
import { app } from "./app.js";
import { config } from "./config/env.js";

app.listen(config.puerto, "0.0.0.0", () => {
  console.log(`API de ReservaUL escuchando en el puerto ${config.puerto}`);
});

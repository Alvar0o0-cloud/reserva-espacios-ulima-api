// Lee las variables de entorno una sola vez y falla con un mensaje claro si falta algo.
import "dotenv/config";

function requerida(nombre) {
  const valor = process.env[nombre];
  if (!valor) throw new Error(`Falta la variable de entorno ${nombre}. Revisa tu archivo .env (copia .env.example).`);
  return valor;
}

export const config = {
  puerto: Number(process.env.PORT ?? 3000),
  databaseUrl: requerida("DATABASE_URL"),
  jwtSecreto: requerida("JWT_SECRET"),
  jwtExpira: process.env.JWT_EXPIRA ?? "8h",
  // "http://localhost:5173,https://usuario.github.io" -> ["http://localhost:5173", "https://usuario.github.io"]
  origenesCors: (process.env.CORS_ORIGINS ?? "http://localhost:5173")
    .split(",")
    .map((origen) => origen.trim().replace(/\/$/, ""))
    .filter(Boolean),
};

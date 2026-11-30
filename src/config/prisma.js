// Única instancia de Prisma para toda la app. Solo los repositorios la usan para consultar.
// Prisma 7 se conecta a PostgreSQL a través del adaptador de "pg".
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import { config } from "./env.js";

const adaptador = new PrismaPg({ connectionString: config.databaseUrl });

export const prisma = new PrismaClient({ adapter: adaptador });

// Para que un servicio agrupe varias operaciones en una transacción sin tocar Prisma:
//   await enTransaccion(async (tx) => { await repoA.algo(..., tx); await repoB.otro(..., tx); });
// Los repositorios reciben "tx" como último parámetro (por defecto usan prisma).
export const enTransaccion = (trabajo, opciones) => prisma.$transaction(trabajo, opciones);

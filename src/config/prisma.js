// Única instancia de Prisma para toda la app. Solo los repositorios la importan.
// Prisma 7 se conecta a PostgreSQL a través del adaptador de "pg".
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import { config } from "./env.js";

const adaptador = new PrismaPg({ connectionString: config.databaseUrl });

export const prisma = new PrismaClient({ adapter: adaptador });

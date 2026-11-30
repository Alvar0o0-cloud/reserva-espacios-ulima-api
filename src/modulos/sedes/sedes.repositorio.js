// Capa 4 · Repositorio: el ÚNICO lugar que habla con la base de datos (Prisma).
// No valida ni decide nada: solo consulta y guarda.
import { prisma } from "../../config/prisma.js";

export function listar() {
  return prisma.sede.findMany({ orderBy: { nombre: "asc" } });
}

export function buscarPorId(idSede) {
  return prisma.sede.findUnique({ where: { id_sede: idSede } });
}

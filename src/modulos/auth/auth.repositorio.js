// HU-1 · Repositorio de cuentas: consultas a USUARIO y SEDE.
import { prisma } from "../../config/prisma.js";

export const buscarPorCorreo = (correo) => prisma.usuario.findUnique({ where: { correo } });

export const buscarPorId = (idUsuario) => prisma.usuario.findUnique({ where: { id_usuario: idUsuario } });

export const existeSede = async (idSede) => (await prisma.sede.count({ where: { id_sede: idSede } })) > 0;

export const crear = (datos) => prisma.usuario.create({ data: datos });

export const actualizar = (idUsuario, datos) => prisma.usuario.update({ where: { id_usuario: idUsuario }, data: datos });

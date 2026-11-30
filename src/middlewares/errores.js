// Manejo central de errores. Express 5 envía aquí los errores de los controladores async,
// así que ningún controlador necesita try/catch.
import { ErrorApi } from "../utils/errores.js";

export function rutaNoEncontrada(req, res) {
  res.status(404).json({ mensaje: `No existe la ruta ${req.method} ${req.originalUrl}.`, errores: {} });
}

// Errores conocidos de Prisma -> código HTTP del contrato.
const ERRORES_PRISMA = {
  P2000: [400, "Uno de los datos es demasiado largo."], // valor más largo que la columna
  P2002: [409, "Ya existe un registro con esos datos."], // dato único repetido
  P2003: [409, "No se puede completar: hay datos relacionados."], // llave foránea
  P2025: [404, "El recurso no existe."], // registro no encontrado
  P2034: [409, "Otra persona modificó estos datos al mismo tiempo. Inténtalo de nuevo."], // transacción en conflicto
};

// eslint-disable-next-line no-unused-vars -- Express reconoce el manejador de errores por sus 4 parámetros
export function manejarErrores(err, req, res, next) {
  if (err instanceof ErrorApi) {
    return res.status(err.status).json({ mensaje: err.message, errores: err.errores });
  }
  if (ERRORES_PRISMA[err.code]) {
    const [status, mensaje] = ERRORES_PRISMA[err.code];
    const campos = err.meta?.target ?? err.meta?.field_name;
    return res.status(status).json({ mensaje, errores: campos ? { campos } : {} });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ mensaje: "El cuerpo de la petición no es un JSON válido.", errores: {} });
  }
  console.error(err);
  res.status(500).json({ mensaje: "Ocurrió un error en el servidor.", errores: {} });
}

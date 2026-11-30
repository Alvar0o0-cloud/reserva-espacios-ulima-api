// Mismos errores que usa el frontend (frontend/src/api/errores.js).
// Los servicios lanzan uno de estos y el middleware de errores responde
// { mensaje, errores } con el código HTTP correspondiente.
export class ErrorApi extends Error {
  constructor(status, mensaje, errores = {}) {
    super(mensaje);
    this.name = "ErrorApi";
    this.status = status;
    this.errores = errores; // errores por campo: { campo: "mensaje" }
  }
}

export const errorValidacion = (errores, mensaje = "Revisa los datos ingresados.") => new ErrorApi(400, mensaje, errores);
export const errorNoAutorizado = (mensaje = "Inicia sesión para continuar.") => new ErrorApi(401, mensaje);
export const errorProhibido = (mensaje = "No tienes permisos para esta acción.") => new ErrorApi(403, mensaje);
export const errorNoEncontrado = (mensaje = "El recurso no existe.") => new ErrorApi(404, mensaje);
export const errorConflicto = (mensaje, errores = {}) => new ErrorApi(409, mensaje, errores);

// Convierte un parámetro de la URL (p. ej. :id) en entero positivo o lanza 400.
export function enteroPositivo(valor, campo = "id") {
  const numero = Number(valor);
  if (!Number.isInteger(numero) || numero <= 0) throw errorValidacion({ [campo]: "Debe ser un número entero positivo." });
  return numero;
}

// Reglas del negocio y catálogos fijos. Son las mismas del frontend
// (frontend/src/constantes/reglas.js y features/catalogo/constantes.js):
// el cliente las usa para avisar antes, pero el servidor es quien las hace cumplir.

export const ROLES = { ESTUDIANTE: "ESTUDIANTE", ENCARGADO: "ENCARGADO" };

// HU-4
export const TOPE_HORAS_SEMANA = 8;
export const HORAS_MINIMAS_CANCELACION = 2;
export const LIMITE_MOTIVO = 200;

// HU-1
export const CARRERAS = [
  "Ingeniería de Sistemas",
  "Ingeniería Industrial",
  "Arquitectura",
  "Comunicación",
  "Derecho",
  "Administración",
  "Psicología",
];
export const CICLOS = ["Primero", "Segundo", "Tercero", "Cuarto", "Quinto", "Sexto", "Séptimo", "Octavo", "Noveno", "Décimo"];
export const LIMITE_NOMBRES = 80;
export const MINUTOS_CODIGO_RECUPERACION = 15;

export const esCorreoUlima = (valor) => /^[^\s@]+@ulima\.edu\.pe$/i.test(String(valor ?? "").trim());
export const esContrasenaValida = (valor) => String(valor ?? "").length >= 8 && /[A-Z]/.test(valor) && /\d/.test(valor);
export const REGLA_CONTRASENA = "Mínimo 8 caracteres, una mayúscula y un número.";
export const normalizarCorreo = (correo) => String(correo ?? "").trim().toLowerCase();

// HU-2 · el código del espacio empieza con la letra de su pabellón.
export const PABELLONES = [
  { nombre: "Pabellón A", prefijo: "A" },
  { nombre: "Biblioteca", prefijo: "B" },
  { nombre: "Pabellón E", prefijo: "E" },
  { nombre: "Edificio de Ingeniería", prefijo: "H" },
  { nombre: "Pabellón N", prefijo: "N" },
  { nombre: "Pabellón Q", prefijo: "Q" },
];
export const ESTADOS_ESPACIO = ["DISPONIBLE", "MANTENIMIENTO", "BAJA"];
// Estado actual -> estados a los que puede pasar.
export const TRANSICIONES = {
  DISPONIBLE: ["MANTENIMIENTO", "BAJA"],
  MANTENIMIENTO: ["DISPONIBLE", "BAJA"],
  BAJA: ["DISPONIBLE"],
};
export const DIAS_SEMANA = ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES", "SABADO", "DOMINGO"];
export const LIMITES_ESPACIO = { codigo: 20, nombre: 150, descripcion: 300, urlFoto: 255, nombreEquipamiento: 80, fotos: 6 };

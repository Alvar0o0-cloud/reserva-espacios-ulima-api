-- CreateEnum
CREATE TYPE "EstadoEspacio" AS ENUM ('DISPONIBLE', 'MANTENIMIENTO', 'BAJA');

-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('ESTUDIANTE', 'ENCARGADO');

-- CreateEnum
CREATE TYPE "EstadoUsuario" AS ENUM ('ACTIVO', 'INACTIVO');

-- CreateEnum
CREATE TYPE "DiaSemana" AS ENUM ('LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO', 'DOMINGO');

-- CreateEnum
CREATE TYPE "EstadoReserva" AS ENUM ('CONFIRMADA', 'CANCELADA');

-- CreateTable
CREATE TABLE "sede" (
    "id_sede" SERIAL NOT NULL,
    "nombre" VARCHAR(80) NOT NULL,

    CONSTRAINT "sede_pkey" PRIMARY KEY ("id_sede")
);

-- CreateTable
CREATE TABLE "tipo_espacio" (
    "id_tipo_espacio" SERIAL NOT NULL,
    "nombre" VARCHAR(60) NOT NULL,

    CONSTRAINT "tipo_espacio_pkey" PRIMARY KEY ("id_tipo_espacio")
);

-- CreateTable
CREATE TABLE "espacio" (
    "id_espacio" SERIAL NOT NULL,
    "codigo" VARCHAR(20) NOT NULL,
    "nombre" VARCHAR(100) NOT NULL,
    "id_sede" INTEGER NOT NULL,
    "id_tipo_espacio" INTEGER NOT NULL,
    "pabellon" VARCHAR(40) NOT NULL,
    "piso" INTEGER NOT NULL,
    "aforo" INTEGER NOT NULL,
    "descripcion" VARCHAR(500),
    "estado" "EstadoEspacio" NOT NULL DEFAULT 'DISPONIBLE',

    CONSTRAINT "espacio_pkey" PRIMARY KEY ("id_espacio")
);

-- CreateTable
CREATE TABLE "foto_espacio" (
    "id_foto" SERIAL NOT NULL,
    "id_espacio" INTEGER NOT NULL,
    "url" VARCHAR(500) NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "foto_espacio_pkey" PRIMARY KEY ("id_foto")
);

-- CreateTable
CREATE TABLE "equipamiento" (
    "id_equipamiento" SERIAL NOT NULL,
    "nombre" VARCHAR(60) NOT NULL,

    CONSTRAINT "equipamiento_pkey" PRIMARY KEY ("id_equipamiento")
);

-- CreateTable
CREATE TABLE "espacio_equipamiento" (
    "id_espacio" INTEGER NOT NULL,
    "id_equipamiento" INTEGER NOT NULL,
    "cantidad" INTEGER NOT NULL,

    CONSTRAINT "espacio_equipamiento_pkey" PRIMARY KEY ("id_espacio","id_equipamiento")
);

-- CreateTable
CREATE TABLE "horario_atencion" (
    "id_horario" SERIAL NOT NULL,
    "id_espacio" INTEGER NOT NULL,
    "dia_semana" "DiaSemana" NOT NULL,
    "hora_apertura" VARCHAR(5),
    "hora_cierre" VARCHAR(5),
    "duracion_bloque" INTEGER NOT NULL DEFAULT 60,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "horario_atencion_pkey" PRIMARY KEY ("id_horario")
);

-- CreateTable
CREATE TABLE "usuario" (
    "id_usuario" SERIAL NOT NULL,
    "nombres" VARCHAR(80) NOT NULL,
    "apellidos" VARCHAR(80) NOT NULL,
    "correo" VARCHAR(120) NOT NULL,
    "contrasena" VARCHAR(100) NOT NULL,
    "rol" "Rol" NOT NULL,
    "codigo" VARCHAR(20),
    "carrera" VARCHAR(80),
    "ciclo" VARCHAR(20),
    "id_sede" INTEGER,
    "estado" "EstadoUsuario" NOT NULL DEFAULT 'ACTIVO',

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id_usuario")
);

-- CreateTable
CREATE TABLE "bloque_horario" (
    "id_bloque" SERIAL NOT NULL,
    "id_espacio" INTEGER NOT NULL,
    "fecha" DATE NOT NULL,
    "hora_inicio" VARCHAR(5) NOT NULL,
    "hora_fin" VARCHAR(5) NOT NULL,

    CONSTRAINT "bloque_horario_pkey" PRIMARY KEY ("id_bloque")
);

-- CreateTable
CREATE TABLE "reserva" (
    "id_reserva" SERIAL NOT NULL,
    "codigo_reserva" VARCHAR(20) NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "id_bloque" INTEGER NOT NULL,
    "motivo" VARCHAR(200) NOT NULL,
    "numero_asistentes" INTEGER NOT NULL,
    "estado" "EstadoReserva" NOT NULL DEFAULT 'CONFIRMADA',
    "fecha_creacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_cancelacion" TIMESTAMP(3),
    "motivo_cancelacion" VARCHAR(300),

    CONSTRAINT "reserva_pkey" PRIMARY KEY ("id_reserva")
);

-- CreateTable
CREATE TABLE "reserva_invitado" (
    "id_invitado" SERIAL NOT NULL,
    "id_reserva" INTEGER NOT NULL,
    "nombre" VARCHAR(160) NOT NULL,
    "correo" VARCHAR(120) NOT NULL,

    CONSTRAINT "reserva_invitado_pkey" PRIMARY KEY ("id_invitado")
);

-- CreateIndex
CREATE UNIQUE INDEX "sede_nombre_key" ON "sede"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "tipo_espacio_nombre_key" ON "tipo_espacio"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "espacio_id_sede_codigo_key" ON "espacio"("id_sede", "codigo");

-- CreateIndex
CREATE UNIQUE INDEX "equipamiento_nombre_key" ON "equipamiento"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "horario_atencion_id_espacio_dia_semana_key" ON "horario_atencion"("id_espacio", "dia_semana");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_correo_key" ON "usuario"("correo");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_codigo_key" ON "usuario"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "bloque_horario_id_espacio_fecha_hora_inicio_key" ON "bloque_horario"("id_espacio", "fecha", "hora_inicio");

-- CreateIndex
CREATE UNIQUE INDEX "reserva_codigo_reserva_key" ON "reserva"("codigo_reserva");

-- CreateIndex
CREATE INDEX "reserva_id_usuario_idx" ON "reserva"("id_usuario");

-- CreateIndex
CREATE INDEX "reserva_id_bloque_idx" ON "reserva"("id_bloque");

-- AddForeignKey
ALTER TABLE "espacio" ADD CONSTRAINT "espacio_id_sede_fkey" FOREIGN KEY ("id_sede") REFERENCES "sede"("id_sede") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "espacio" ADD CONSTRAINT "espacio_id_tipo_espacio_fkey" FOREIGN KEY ("id_tipo_espacio") REFERENCES "tipo_espacio"("id_tipo_espacio") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "foto_espacio" ADD CONSTRAINT "foto_espacio_id_espacio_fkey" FOREIGN KEY ("id_espacio") REFERENCES "espacio"("id_espacio") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "espacio_equipamiento" ADD CONSTRAINT "espacio_equipamiento_id_espacio_fkey" FOREIGN KEY ("id_espacio") REFERENCES "espacio"("id_espacio") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "espacio_equipamiento" ADD CONSTRAINT "espacio_equipamiento_id_equipamiento_fkey" FOREIGN KEY ("id_equipamiento") REFERENCES "equipamiento"("id_equipamiento") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "horario_atencion" ADD CONSTRAINT "horario_atencion_id_espacio_fkey" FOREIGN KEY ("id_espacio") REFERENCES "espacio"("id_espacio") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_id_sede_fkey" FOREIGN KEY ("id_sede") REFERENCES "sede"("id_sede") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bloque_horario" ADD CONSTRAINT "bloque_horario_id_espacio_fkey" FOREIGN KEY ("id_espacio") REFERENCES "espacio"("id_espacio") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id_usuario") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_id_bloque_fkey" FOREIGN KEY ("id_bloque") REFERENCES "bloque_horario"("id_bloque") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserva_invitado" ADD CONSTRAINT "reserva_invitado_id_reserva_fkey" FOREIGN KEY ("id_reserva") REFERENCES "reserva"("id_reserva") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "equipamiento" ALTER COLUMN "nombre" SET DATA TYPE VARCHAR(80);

-- AlterTable
ALTER TABLE "espacio" ALTER COLUMN "nombre" SET DATA TYPE VARCHAR(150);

-- AlterTable
ALTER TABLE "reserva" ALTER COLUMN "motivo_cancelacion" SET DATA TYPE VARCHAR(500);

-- AlterTable
ALTER TABLE "usuario" ADD COLUMN     "codigo_recuperacion" VARCHAR(100),
ADD COLUMN     "recuperacion_expira" TIMESTAMP(3);

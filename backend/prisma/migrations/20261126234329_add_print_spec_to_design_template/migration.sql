-- CreateEnum
CREATE TYPE "PrintTechnique" AS ENUM ('SUBLIMACAO', 'DTF', 'LASER');

-- CreateEnum
CREATE TYPE "PrintAreaMode" AS ENUM ('VOLTA', 'FRENTE', 'FRENTE_VERSO', 'PECA_INTEIRA');

-- AlterTable
ALTER TABLE "DesignTemplate" ADD COLUMN     "areaMode" "PrintAreaMode" NOT NULL DEFAULT 'FRENTE',
ADD COLUMN     "bleedMm" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "mirror" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "technique" "PrintTechnique" NOT NULL DEFAULT 'SUBLIMACAO';

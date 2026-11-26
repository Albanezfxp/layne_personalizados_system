-- CreateEnum
CREATE TYPE "CategoryAccent" AS ENUM ('AZUL', 'VERDE', 'ROXO', 'AMARELO', 'NEUTRO');

-- CreateEnum
CREATE TYPE "ProductHighlight" AS ENUM ('MAIS_VENDIDO', 'NOVO');

-- DropIndex
DROP INDEX "ProductVariant_productId_color_size_key";

-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "accent" "CategoryAccent" NOT NULL DEFAULT 'NEUTRO';

-- AlterTable
ALTER TABLE "DesignTemplate" ADD COLUMN     "idealDpi" INTEGER NOT NULL DEFAULT 300,
ADD COLUMN     "viewBoxHeight" INTEGER NOT NULL DEFAULT 160,
ADD COLUMN     "viewBoxWidth" INTEGER NOT NULL DEFAULT 160,
ALTER COLUMN "baseImageUrl" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "artKey" TEXT NOT NULL,
ADD COLUMN     "capacity" TEXT,
ADD COLUMN     "highlight" "ProductHighlight",
ADD COLUMN     "position" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "variantLabel" TEXT;

-- AlterTable
ALTER TABLE "ProductImage" ADD COLUMN     "colorId" TEXT;

-- AlterTable
ALTER TABLE "ProductVariant" DROP COLUMN "color",
ADD COLUMN     "colorId" TEXT;

-- CreateTable
CREATE TABLE "Color" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "hex" TEXT NOT NULL,
    "translucent" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Color_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Color_slug_key" ON "Color"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Color_name_key" ON "Color"("name");

-- CreateIndex
CREATE INDEX "ProductVariant_colorId_idx" ON "ProductVariant"("colorId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_productId_colorId_size_key" ON "ProductVariant"("productId", "colorId", "size");

-- AddForeignKey
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_colorId_fkey" FOREIGN KEY ("colorId") REFERENCES "Color"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_colorId_fkey" FOREIGN KEY ("colorId") REFERENCES "Color"("id") ON DELETE SET NULL ON UPDATE CASCADE;


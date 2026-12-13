/*
  Warnings:

  - You are about to drop the column `cepEnd` on the `ShippingZone` table. All the data in the column will be lost.
  - You are about to drop the column `cepStart` on the `ShippingZone` table. All the data in the column will be lost.
  - You are about to drop the column `neighborhood` on the `ShippingZone` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "ShippingZone" DROP COLUMN "cepEnd",
DROP COLUMN "cepStart",
DROP COLUMN "neighborhood",
ADD COLUMN     "aConfirmar" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "ShippingNeighborhood" (
    "id" TEXT NOT NULL,
    "zoneId" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShippingNeighborhood_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PickupSettings" (
    "id" TEXT NOT NULL DEFAULT 'unico',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "address" TEXT,
    "schedule" TEXT,
    "instructions" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PickupSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ShippingNeighborhood_zoneId_idx" ON "ShippingNeighborhood"("zoneId");

-- CreateIndex
CREATE UNIQUE INDEX "ShippingNeighborhood_city_nameKey_key" ON "ShippingNeighborhood"("city", "nameKey");

-- AddForeignKey
ALTER TABLE "ShippingNeighborhood" ADD CONSTRAINT "ShippingNeighborhood_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "ShippingZone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

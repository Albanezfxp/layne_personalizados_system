-- CreateTable
CREATE TABLE "StoreSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "storeName" TEXT NOT NULL DEFAULT 'Layne Personalizados',
    "whatsapp" TEXT,
    "replyToEmail" TEXT,
    "pickupAddress" TEXT,
    "pickupHours" TEXT,
    "footerPhrase" TEXT NOT NULL DEFAULT 'Pedidos só pelo site · Envio ou retirada',
    "lowStockThreshold" INTEGER NOT NULL DEFAULT 5,
    "allowPickup" BOOLEAN NOT NULL DEFAULT true,
    "allowDelivery" BOOLEAN NOT NULL DEFAULT true,
    "ordersPaused" BOOLEAN NOT NULL DEFAULT false,
    "pausedMessage" TEXT,
    "maxArtSizeMb" INTEGER NOT NULL DEFAULT 60,
    "acceptedArtTypes" TEXT[] DEFAULT ARRAY['png', 'jpg', 'webp', 'svg', 'pdf']::TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoreSettings_pkey" PRIMARY KEY ("id")
);

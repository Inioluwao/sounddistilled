-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "discountable" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "lowStockAlert" INTEGER,
ADD COLUMN     "lowStockAlertedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ProductVariant" ADD COLUMN     "lowStockAlert" INTEGER,
ADD COLUMN     "lowStockAlertedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "ProductEvent" (
    "id" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProductEvent_visitorId_at_idx" ON "ProductEvent"("visitorId", "at");

-- CreateIndex
CREATE INDEX "ProductEvent_productId_kind_idx" ON "ProductEvent"("productId", "kind");

-- CreateIndex
CREATE INDEX "ProductEvent_at_idx" ON "ProductEvent"("at");

-- AddForeignKey
ALTER TABLE "ProductEvent" ADD CONSTRAINT "ProductEvent_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

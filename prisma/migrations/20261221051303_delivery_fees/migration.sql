-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "deliveryConfirmed" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Region" ADD COLUMN     "deliveryFee" INTEGER;

-- Orders that already have a fee were confirmed by the shop.
UPDATE "Order" SET "deliveryConfirmed" = true WHERE "deliveryFee" > 0;

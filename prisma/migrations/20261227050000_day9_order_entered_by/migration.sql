-- Day 9: who entered a phone, WhatsApp or walk-in sale (additive only; preview and live share one database).
ALTER TABLE "Order" ADD COLUMN "enteredById" TEXT;
ALTER TABLE "Order" ADD COLUMN "enteredByName" TEXT;
CREATE INDEX "Order_enteredById_idx" ON "Order"("enteredById");

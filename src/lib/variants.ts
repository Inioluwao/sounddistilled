import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";

type Tx = Prisma.TransactionClient | PrismaClient;

/** A product with options keeps its own stock as the total of its options, so lists, filters and the dashboard stay right. */
export async function syncProductStock(tx: Tx, productId: string) {
  const variants = await tx.productVariant.findMany({ where: { productId }, select: { stock: true } });
  if (!variants.length) return;
  await tx.product.update({ where: { id: productId }, data: { stock: variants.reduce((n, v) => n + v.stock, 0) } });
}

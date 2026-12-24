/**
 * Fills a LOCAL database with a few example products, an order and an enquiry, for trying the
 * store out and for the admin guide's screenshots. Refuses to run against any database that
 * isn't on this computer, so it can never touch the live store.
 *   npx tsx scripts/demo-data.ts
 */
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const url = process.env.DATABASE_URL ?? "";
if (!/@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) {
  console.error("demo-data only runs against a database on localhost.");
  process.exit(1);
}
const db = new PrismaClient();
const naira = (n: number) => Math.round(n * 100);

async function main() {
  if (await db.product.count()) {
    console.log("Products already exist; nothing added.");
    return;
  }
  const yamaha = await db.brand.create({ data: { name: "Yamaha", slug: "yamaha" } });
  const shure = await db.brand.create({ data: { name: "Shure", slug: "shure" } });
  const jbl = await db.brand.create({ data: { name: "JBL", slug: "jbl" } });
  const dxr = await db.series.create({ data: { name: "DXR", slug: "dxr", brandId: yamaha.id } });
  const cat = async (slug: string) => (await db.category.findFirst({ where: { slug: { contains: slug } } }))?.id;

  const items = [
    { name: "Yamaha DXR12 Active Speaker", brandId: yamaha.id, seriesId: dxr.id, price: 850000, stock: 6, cat: "active", type: "Active PA speaker", specs: "Power: 1100 W\nWoofer: 12 inch\nWeight: 19.3 kg" },
    { name: "Shure SM58 Vocal Microphone", brandId: shure.id, price: 95000, stock: 25, cat: "dynamic", type: "Dynamic microphone", specs: "Pattern: Cardioid\nConnector: XLR" },
    { name: "JBL EON715 Powered Speaker", brandId: jbl.id, price: 720000, stock: 2, cat: "portable", type: "Powered speaker", specs: "Power: 1300 W\nBluetooth: Yes" },
    { name: "Digital Mixer 16 Channel", price: 640000, stock: 3, cat: "digital", type: "Digital mixer", source: "NON_OFFICIAL", specs: "Channels: 16\nEffects: Built in" },
    { name: "XLR Microphone Cable", price: 8500, stock: 0, cat: "cable", type: "Cable", specs: "Connectors: XLR male to female" },
  ];
  const ids: string[] = [];
  for (const [i, it] of items.entries()) {
    const slug = it.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const categoryId = await cat(it.cat);
    const p = await db.product.create({
      data: {
        name: it.name,
        slug,
        sku: `SD-${1001 + i}`,
        description: `${it.name}, ready for churches, venues and events. Example product for trying the store.`,
        productType: it.type,
        specs: it.specs,
        brandId: it.brandId ?? null,
        seriesId: it.seriesId ?? null,
        price: naira(it.price),
        stock: it.stock,
        status: "PUBLISHED",
        source: it.source ?? "OFFICIAL",
        ...(categoryId ? { categories: { create: { categoryId } } } : {}),
      },
    });
    ids.push(p.id);
  }
  const cable = await db.product.findFirstOrThrow({ where: { slug: "xlr-microphone-cable" } });
  await db.productVariant.createMany({
    data: [
      { productId: cable.id, name: "5 m", stock: 10, sortOrder: 0 },
      { productId: cable.id, name: "10 m", stock: 4, price: naira(12000), sortOrder: 1 },
    ],
  });
  await db.product.update({ where: { id: cable.id }, data: { stock: 14 } });

  const lagos = await db.region.findFirst({ where: { name: { contains: "Lagos" } } });
  if (lagos) await db.region.update({ where: { id: lagos.id }, data: { deliveryFee: naira(5000) } });
  const mic = await db.product.findFirstOrThrow({ where: { slug: "shure-sm58-vocal-microphone" } });
  const subtotal = mic.price * 2;
  await db.order.create({
    data: {
      accessToken: randomBytes(24).toString("hex"),
      paymentMethod: "BANK_TRANSFER",
      customerName: "Ada Okafor",
      email: "ada@example.com",
      phone: "+234 800 000 0000",
      address: "12 Example Street",
      city: "Ikeja",
      regionId: lagos?.id ?? null,
      regionName: lagos?.name ?? null,
      currency: "NGN",
      subtotal,
      deliveryFee: naira(5000),
      deliveryConfirmed: true,
      total: subtotal + naira(5000),
      items: { create: { productId: mic.id, name: mic.name, sku: mic.sku, unitPrice: mic.price, quantity: 2, lineTotal: subtotal } },
    },
  });
  await db.product.update({ where: { id: mic.id }, data: { stock: { decrement: 2 } } });
  await db.enquiry.create({
    data: { service: "event-rentals", name: "Tunde Bello", phone: "+234 800 000 0001", eventDate: "Saturday 10 January", location: "Lekki", message: "We need speakers and two microphones for a wedding of about 200 guests." },
  });
  await db.setting.upsert({ where: { key: "bankName" }, update: {}, create: { key: "bankName", value: "Example Bank" } });
  await db.setting.upsert({ where: { key: "bankAccountName" }, update: {}, create: { key: "bankAccountName", value: "Soundistilled Ventures" } });
  await db.setting.upsert({ where: { key: "bankAccountNumber" }, update: {}, create: { key: "bankAccountNumber", value: "0000000000" } });
  console.log(`Added ${ids.length} products, 1 order and 1 enquiry.`);
}

main().finally(() => db.$disconnect());

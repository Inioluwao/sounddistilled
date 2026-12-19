import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { CATEGORY_TREE, NIGERIAN_STATES, type CategoryNode } from "../src/lib/catalog-seed-data";
import { slugify } from "../src/lib/slug";

const prisma = new PrismaClient();

async function seedCategories(nodes: CategoryNode[], parent: { id: string; slug: string } | null) {
  for (const [index, node] of nodes.entries()) {
    const slug = parent ? `${parent.slug}-${slugify(node.name)}` : slugify(node.name);
    const category = await prisma.category.upsert({
      where: { slug },
      update: {},
      create: { name: node.name, slug, parentId: parent?.id ?? null, sortOrder: index },
    });
    if (node.children?.length) await seedCategories(node.children, category);
  }
}

async function seedRegions() {
  for (const [index, state] of NIGERIAN_STATES.entries()) {
    await prisma.region.upsert({
      where: { code: state.code },
      update: {},
      create: { name: state.name, code: state.code, kind: "STATE", sortOrder: index },
    });
  }
}

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.log("ADMIN_EMAIL / ADMIN_PASSWORD not set: skipping admin account.");
    return;
  }
  const existing = await prisma.adminUser.findUnique({ where: { email } });
  if (existing) {
    console.log(`Admin ${email} already exists (password unchanged).`);
    return;
  }
  await prisma.adminUser.create({
    data: { email, name: "Administrator", passwordHash: await bcrypt.hash(password, 12) },
  });
  console.log(`Created admin ${email}.`);
}

async function main() {
  await seedCategories(CATEGORY_TREE, null);
  await seedRegions();
  await seedAdmin();
  const [categories, regions] = await Promise.all([prisma.category.count(), prisma.region.count()]);
  console.log(`Seed done: ${categories} categories, ${regions} regions.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

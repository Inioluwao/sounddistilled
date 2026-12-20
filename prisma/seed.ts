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

// Remembers which ADMIN_PASSWORD was last applied (as a bcrypt hash), so a new
// value set in Vercel replaces the password on the next deploy, while a password
// changed inside the portal is kept until the Vercel value changes again.
const ENV_PASSWORD_KEY = "_envAdminPasswordHash";

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.log("ADMIN_EMAIL / ADMIN_PASSWORD not set: skipping admin account.");
    return;
  }
  if (password.length < 10) {
    console.log("ADMIN_PASSWORD is shorter than 10 characters: skipping admin account.");
    return;
  }
  const applied = await prisma.setting.findUnique({ where: { key: ENV_PASSWORD_KEY } });
  const envChanged = !applied || !(await bcrypt.compare(password, applied.value));
  const existing = await prisma.adminUser.findUnique({ where: { email } });

  if (existing && !envChanged) {
    console.log(`Admin ${email} already exists (password unchanged).`);
    return;
  }
  const passwordHash = await bcrypt.hash(password, 12);
  if (existing) {
    await prisma.adminUser.update({ where: { email }, data: { passwordHash, passwordChangedAt: new Date() } });
    console.log(`Admin ${email}: password updated from ADMIN_PASSWORD.`);
  } else {
    await prisma.adminUser.create({ data: { email, name: "Administrator", passwordHash } });
    console.log(`Created admin ${email}.`);
  }
  await prisma.setting.upsert({
    where: { key: ENV_PASSWORD_KEY },
    update: { value: passwordHash },
    create: { key: ENV_PASSWORD_KEY, value: passwordHash },
  });
}

// Safe to run on every deploy: the starting categories and locations are only
// added to an empty table, so the client's own edits and deletions are kept.
async function main() {
  if ((await prisma.category.count()) === 0) await seedCategories(CATEGORY_TREE, null);
  else console.log("Categories already exist: leaving them as they are.");
  if ((await prisma.region.count()) === 0) await seedRegions();
  else console.log("Locations already exist: leaving them as they are.");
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

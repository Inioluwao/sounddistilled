/**
 * Create an admin account or reset its password.
 * Usage: npm run admin:create -- someone@example.com "a long password" "Their Name"
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const [emailArg, password, name] = process.argv.slice(2);
  const email = emailArg?.trim().toLowerCase();
  if (!email || !password) {
    console.error('Usage: npm run admin:create -- email@example.com "password" ["Name"]');
    process.exit(1);
  }
  if (password.length < 10) {
    console.error("Use a password of at least 10 characters.");
    process.exit(1);
  }
  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.adminUser.upsert({
    where: { email },
    update: { passwordHash, passwordChangedAt: new Date(), ...(name ? { name } : {}) },
    create: { email, passwordHash, name: name ?? null },
  });
  console.log(`Admin ${email} is ready.`);
}

main().finally(() => prisma.$disconnect());

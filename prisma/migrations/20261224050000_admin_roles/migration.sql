-- Roles: ADMIN (everything but the owner's pages) or STAFF (products only).
ALTER TABLE "AdminUser" ADD COLUMN "role" TEXT NOT NULL DEFAULT 'ADMIN';

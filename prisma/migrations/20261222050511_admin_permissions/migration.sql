-- AlterTable
ALTER TABLE "AdminUser" ADD COLUMN     "canAddUsers" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "canChangePasswords" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "canRemoveUsers" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "disabled" BOOLEAN NOT NULL DEFAULT false;

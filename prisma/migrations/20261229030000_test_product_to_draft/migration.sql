-- Nix 2026-12-29 ("set to draft for me"): the trial product "test" (2,000 naira) comes off the live shop.
-- Data only, runs once. The slug is unique, and the name and price must match too, so at most this one product changes.
-- Nothing is deleted, and it can be published again in Admin > Products: this never runs a second time.
UPDATE "Product" SET "status" = 'DRAFT', "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'test' AND "name" = 'test' AND "price" = 200000 AND "status" = 'PUBLISHED';

-- Day 8: Nix 2026-12-25 "Reviews is alright", so reviews are switched on.
-- Data only (no schema change): a saved "no" from before becomes "yes". Admin > Settings can still turn them off.
UPDATE "Setting" SET "value" = 'yes', "updatedAt" = CURRENT_TIMESTAMP WHERE "key" = 'reviewsEnabled' AND "value" = 'no';

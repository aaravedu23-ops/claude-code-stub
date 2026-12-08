-- Stub Plus: plan fields on user
ALTER TABLE "user" ADD COLUMN "founder" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "user" ADD COLUMN "planChosen" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "user" ADD COLUMN "stripeCustomerId" TEXT;
ALTER TABLE "user" ADD COLUMN "stripeSubscriptionId" TEXT;
ALTER TABLE "user" ADD COLUMN "subscriptionStatus" TEXT;
ALTER TABLE "user" ADD COLUMN "planInterval" TEXT;
ALTER TABLE "user" ADD COLUMN "planPeriodEnd" TIMESTAMP(3);
ALTER TABLE "user" ADD COLUMN "planCancelAtEnd" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "user_stripeCustomerId_key" ON "user"("stripeCustomerId");

-- Everyone who already has an account skips the new Free-or-Plus step,
-- and the first 50 accounts ever made are founding members (Plus free for life).
UPDATE "user" SET "planChosen" = true;
UPDATE "user" SET "founder" = true
WHERE "id" IN (SELECT "id" FROM "user" ORDER BY "createdAt" ASC LIMIT 50);

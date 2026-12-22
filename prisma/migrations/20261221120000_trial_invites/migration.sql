ALTER TABLE "user" ADD COLUMN "inviteCode" TEXT;
ALTER TABLE "user" ADD COLUMN "invitedById" TEXT;
ALTER TABLE "user" ADD COLUMN "bonusPlusUntil" TIMESTAMP(3);
ALTER TABLE "user" ADD COLUMN "inviteRewards" INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX "user_inviteCode_key" ON "user"("inviteCode");

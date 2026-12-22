import "server-only";
import { randomBytes } from "node:crypto";
import { appUrl } from "@/lib/app-url";
import { prisma } from "@/lib/db";
import { emailShell, sendEmail } from "@/lib/email";
import { FRIEND_DAYS, INVITE_DAYS, MAX_INVITE_REWARDS, PRICES } from "@/lib/plan";
import { stripe } from "@/lib/stripe";

/** Cookie that carries an invite code from /invite/<code> through sign-up. */
export const INVITE_COOKIE = "stub_invite";
export const INVITE_CODE = /^[a-z0-9]{8}$/;

const DAY = 24 * 60 * 60 * 1000;
/** Only accounts this new can claim an invite, so old accounts can't farm free months. */
const CLAIM_WINDOW = 2 * DAY;

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
function newCode() {
  return Array.from(randomBytes(8), (b) => ALPHABET[b % ALPHABET.length]).join("");
}

/** This user's invite code, made the first time it's asked for. */
export async function getInviteCode(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { inviteCode: true } });
  if (u?.inviteCode) return u.inviteCode;
  for (let i = 0; i < 5; i++) {
    try {
      await prisma.user.updateMany({ where: { id: userId, inviteCode: null }, data: { inviteCode: newCode() } });
      const made = await prisma.user.findUnique({ where: { id: userId }, select: { inviteCode: true } });
      if (made?.inviteCode) return made.inviteCode;
    } catch {
      // A code clash (very rare) or another tab set one first: re-read and retry.
      const again = await prisma.user.findUnique({ where: { id: userId }, select: { inviteCode: true } });
      if (again?.inviteCode) return again.inviteCode;
    }
  }
  throw new Error("Couldn't make an invite code.");
}

export const inviteUrl = (code: string) => `${appUrl()}/invite/${code}`;

const later = (from: Date | null | undefined, days = INVITE_DAYS) => new Date(Math.max(Date.now(), from?.getTime() ?? 0) + days * DAY);

/**
 * Gives a brand-new account its free week from a friend's invite, and rewards the friend.
 * The friend gets a month of free Plus, or a month's credit on their bill if they already pay.
 * Founders already have Plus, so they get nothing extra. Returns true if the invite was used.
 */
export async function claimInvite(userId: string, code: string) {
  if (!INVITE_CODE.test(code)) return false;
  const [me, inviter] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true, invitedById: true, bonusPlusUntil: true, founder: true } }),
    prisma.user.findUnique({
      where: { inviteCode: code },
      select: { id: true, email: true, founder: true, inviteRewards: true, bonusPlusUntil: true, stripeCustomerId: true, subscriptionStatus: true },
    }),
  ]);
  if (!me || !inviter || inviter.id === userId || me.invitedById) return false;
  if (Date.now() - me.createdAt.getTime() > CLAIM_WINDOW) return false;

  // Mark the claim first; the where clause makes a double claim a no-op.
  const claimed = await prisma.user.updateMany({
    where: { id: userId, invitedById: null },
    data: { invitedById: inviter.id, ...(me.founder ? {} : { bonusPlusUntil: later(me.bonusPlusUntil, FRIEND_DAYS) }) },
  });
  if (claimed.count === 0) return false;

  if (inviter.founder || inviter.inviteRewards >= MAX_INVITE_REWARDS) return true;
  const paying = !!inviter.stripeCustomerId && (inviter.subscriptionStatus === "active" || inviter.subscriptionStatus === "trialing");
  let reward: string;
  if (paying && stripe) {
    await stripe.customers.createBalanceTransaction(
      inviter.stripeCustomerId!,
      { amount: -PRICES.month.cents, currency: "usd", description: "Invite reward: a month of Stub Plus" },
      { idempotencyKey: `invite-credit:${userId}` },
    );
    reward = `We added a ${PRICES.month.label} credit to your Stub Plus bill, so a month is on us.`;
  } else {
    const until = later(inviter.bonusPlusUntil);
    await prisma.user.update({ where: { id: inviter.id }, data: { bonusPlusUntil: until } });
    reward = `You have Stub Plus free until <strong>${until.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</strong>.`;
  }
  await prisma.user.update({ where: { id: inviter.id }, data: { inviteRewards: { increment: 1 } } });

  try {
    const lines = ["A friend just joined Stub with your invite link. Thanks for spreading the word!", reward];
    await sendEmail({
      to: inviter.email,
      subject: "Your friend joined Stub: a free month of Plus for you",
      html: emailShell(lines.map((l) => `<p style="margin:0 0 12px">${l}</p>`).join("")),
      text: lines.map((l) => l.replace(/<[^>]+>/g, "")).join("\n\n"),
    });
  } catch (err) {
    console.error("Invite reward email failed", err);
  }
  return true;
}

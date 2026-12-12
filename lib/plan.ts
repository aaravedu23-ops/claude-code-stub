import "server-only";
import { prisma } from "@/lib/db";

/** The first this-many accounts get Stub Plus free for as long as Stub runs. */
export const FOUNDER_LIMIT = 50;

export const PRICES = {
  month: { cents: 400, label: "$4", per: "month" },
  year: { cents: 4000, label: "$40", per: "year", note: "2 months free" },
} as const;
export type Interval = keyof typeof PRICES;

/** Stripe statuses that still count as paid. past_due keeps access while Stripe retries the card. */
const PAID = new Set(["active", "trialing", "past_due"]);

export type Plan = {
  plus: boolean;
  founder: boolean;
  /** Paying through Stripe (as opposed to founder access). */
  paid: boolean;
  interval: Interval | null;
  periodEnd: Date | null;
  cancelAtEnd: boolean;
  hasCustomer: boolean;
  planChosen: boolean;
};

export async function getPlan(userId: string): Promise<Plan> {
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      founder: true,
      planChosen: true,
      stripeCustomerId: true,
      subscriptionStatus: true,
      planInterval: true,
      planPeriodEnd: true,
      planCancelAtEnd: true,
    },
  });
  const paid = !!u?.subscriptionStatus && PAID.has(u.subscriptionStatus);
  return {
    plus: !!u?.founder || paid,
    founder: !!u?.founder,
    paid,
    interval: u?.planInterval === "month" || u?.planInterval === "year" ? u.planInterval : null,
    periodEnd: u?.planPeriodEnd ?? null,
    cancelAtEnd: !!u?.planCancelAtEnd,
    hasCustomer: !!u?.stripeCustomerId,
    planChosen: !!u?.planChosen,
  };
}

/** Free accounts get this many AI receipt scans a month, so they can see what Plus does. */
export const FREE_AI_SCANS = 3;

function scanKey(userId: string) {
  const d = new Date();
  return `ai-scan:${userId}:${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Free AI scans left this month. */
export async function freeScansLeft(userId: string) {
  const c = await prisma.counter.findUnique({ where: { key: scanKey(userId) } });
  return Math.max(0, FREE_AI_SCANS - (c?.value ?? 0));
}

/** Uses one free AI scan and returns how many are left. */
export async function spendFreeScan(userId: string) {
  const c = await prisma.counter.upsert({
    where: { key: scanKey(userId) },
    create: { key: scanKey(userId), value: 1 },
    update: { value: { increment: 1 } },
  });
  return Math.max(0, FREE_AI_SCANS - c.value);
}

/** Erases a deleted account's scan counts. */
export async function clearScanCounts(userId: string) {
  await prisma.counter.deleteMany({ where: { key: { startsWith: `ai-scan:${userId}:` } } });
}

export async function isPlus(userId: string) {
  return (await getPlan(userId)).plus;
}

/**
 * Makes a new account a founding member if it's one of the first 50 accounts ever made.
 * Counts every sign-up (not current accounts), so deleting accounts never opens up a spot. Never throws.
 */
export async function grantFounderIfEarly(userId: string) {
  try {
    const counter = await prisma.counter.upsert({
      where: { key: "signups" },
      create: { key: "signups", value: 1 },
      update: { value: { increment: 1 } },
    });
    if (counter.value <= FOUNDER_LIMIT) await prisma.user.update({ where: { id: userId }, data: { founder: true } });
  } catch (err) {
    console.error("Founder check failed", err);
  }
}

export async function founderSpotsLeft() {
  return Math.max(0, FOUNDER_LIMIT - (await prisma.user.count({ where: { founder: true } })));
}

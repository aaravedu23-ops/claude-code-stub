import "server-only";
import Stripe from "stripe";
import { prisma } from "@/lib/db";
import type { Interval } from "@/lib/plan";

/** Null until STRIPE_SECRET_KEY is set, so the site keeps working without payments. */
export const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;

export const priceIds: Record<Interval, string | undefined> = {
  month: process.env.STRIPE_PRICE_MONTHLY,
  year: process.env.STRIPE_PRICE_YEARLY,
};

export const billingEnabled = !!(stripe && priceIds.month && priceIds.year);

/** Subscription states that still need the customer's attention: no new checkout while one exists. */
const OPEN = new Set(["active", "trialing", "past_due", "unpaid", "incomplete", "paused"]);

/** The subscription that decides a customer's plan: a live one first, else the newest. */
export async function currentSubscription(customerId: string) {
  if (!stripe) return null;
  const { data } = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 10 });
  return data.find((s) => OPEN.has(s.status)) ?? data.sort((a, b) => b.created - a.created)[0] ?? null;
}

/** True when the customer already has a subscription in progress (paid, failing or unfinished). */
export async function hasOpenSubscription(customerId: string) {
  const sub = await currentSubscription(customerId);
  return !!sub && OPEN.has(sub.status);
}

/**
 * Re-reads the customer's subscriptions from Stripe and saves the current one.
 * Webhooks can arrive out of order, so the event's own copy may be stale; Stripe's
 * live state is always right.
 */
export async function syncCustomer(customerId: string) {
  const sub = await currentSubscription(customerId);
  if (sub) await syncSubscription(sub);
}

/**
 * Turned auto-renew off at checkout: Stripe Checkout can't do that itself, so the choice rides along
 * as metadata and is applied here, once. Changing it later in Manage billing isn't undone.
 */
async function applyAutoRenewChoice(sub: Stripe.Subscription) {
  if (!stripe || sub.metadata?.auto_renew !== "off" || sub.cancel_at_period_end) return sub;
  if (sub.status !== "active" && sub.status !== "trialing") return sub;
  return stripe.subscriptions.update(sub.id, { cancel_at_period_end: true, metadata: { auto_renew: "applied" } });
}

/** Copies a Stripe subscription onto the user who owns its customer. */
export async function syncSubscription(input: Stripe.Subscription) {
  const sub = await applyAutoRenewChoice(input);
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const item = sub.items.data[0];
  const interval = item?.price.recurring?.interval;
  const ended = sub.status === "canceled" || sub.status === "incomplete_expired";
  await prisma.user.updateMany({
    where: { stripeCustomerId: customerId },
    data: {
      stripeSubscriptionId: ended ? null : sub.id,
      subscriptionStatus: sub.status,
      planInterval: interval === "month" || interval === "year" ? interval : null,
      planPeriodEnd: item?.current_period_end ? new Date(item.current_period_end * 1000) : null,
      planCancelAtEnd: !!sub.cancel_at_period_end || !!sub.cancel_at,
      planChosen: true,
    },
  });
}

/** True if this customer has ever had a subscription, even one that ended. Free trials are once per person. */
export async function hasEverSubscribed(customerId: string) {
  if (!stripe) return false;
  const { data } = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 1 });
  return data.length > 0;
}

const LAUNCH_COUPON_ID = "stub-plus-first-year";
let launchCoupon: string | null = null;

/**
 * The coupon that makes the first year on the yearly plan $30 instead of $40.
 * Made in Stripe the first time it's needed, so nobody has to set it up by hand.
 * It lasts 12 months, so it covers the first yearly charge (even after a free trial) and not the renewal.
 */
export async function launchCouponId() {
  if (!stripe || !priceIds.year) return null;
  if (launchCoupon) return launchCoupon;
  try {
    await stripe.coupons.retrieve(LAUNCH_COUPON_ID);
  } catch {
    const price = await stripe.prices.retrieve(priceIds.year);
    const product = typeof price.product === "string" ? price.product : price.product.id;
    await stripe.coupons.create(
      {
        id: LAUNCH_COUPON_ID,
        name: "Launch price: first year $30",
        amount_off: 1000,
        currency: price.currency,
        duration: "repeating",
        duration_in_months: 12,
        applies_to: { products: [product] },
      },
      { idempotencyKey: `coupon:${LAUNCH_COUPON_ID}` },
    );
  }
  launchCoupon = LAUNCH_COUPON_ID;
  return launchCoupon;
}

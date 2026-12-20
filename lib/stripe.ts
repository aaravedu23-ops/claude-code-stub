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

/** Copies a Stripe subscription onto the user who owns its customer. */
export async function syncSubscription(sub: Stripe.Subscription) {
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

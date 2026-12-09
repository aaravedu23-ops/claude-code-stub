import "server-only";
import type Stripe from "stripe";
import { prisma } from "@/lib/db";
import { stripe } from "@/lib/stripe";

/** Change-of-mind refunds are allowed this many days after a charge. */
export const REFUND_WINDOW_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

export type Charge = {
  invoiceId: string;
  paymentIntentId: string;
  amount: number;
  chargedAt: Date;
  /** Status of an existing refund request for this charge, if any. */
  request: "pending" | "approved" | "denied" | null;
};

export const withinWindow = (chargedAt: Date, at = new Date()) => at.getTime() - chargedAt.getTime() <= REFUND_WINDOW_DAYS * DAY;
export const daysBetween = (a: Date, b: Date) => Math.floor(Math.abs(b.getTime() - a.getTime()) / DAY);

function paymentIntentOf(inv: Stripe.Invoice) {
  for (const p of inv.payments?.data ?? []) {
    const pi = p.payment.payment_intent;
    if (pi) return typeof pi === "string" ? pi : pi.id;
  }
  return null;
}

/** The customer's paid Stub Plus charges from the last 90 days, straight from Stripe. */
export async function listCharges(userId: string): Promise<Charge[]> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { stripeCustomerId: true } });
  if (!stripe || !u?.stripeCustomerId) return [];
  const since = Math.floor((Date.now() - 90 * DAY) / 1000);
  const invoices = await stripe.invoices.list({
    customer: u.stripeCustomerId,
    status: "paid",
    created: { gte: since },
    limit: 24,
    expand: ["data.payments"],
  });
  const requests = await prisma.refundRequest.findMany({
    where: { userId, invoiceId: { in: invoices.data.map((i) => i.id!) } },
    orderBy: { createdAt: "desc" },
    select: { invoiceId: true, status: true },
  });
  const latest = new Map<string, string>();
  for (const r of requests) if (!latest.has(r.invoiceId)) latest.set(r.invoiceId, r.status);

  return invoices.data
    .filter((i) => i.amount_paid > 0)
    .flatMap((i) => {
      const pi = paymentIntentOf(i);
      if (!pi) return [];
      const status = latest.get(i.id!);
      return [{
        invoiceId: i.id!,
        paymentIntentId: pi,
        amount: i.amount_paid,
        chargedAt: new Date((i.status_transitions?.paid_at ?? i.created) * 1000),
        request: status === "pending" || status === "approved" || status === "denied" ? status : null,
      }];
    });
}

/** What Stripe says about when the subscription behind an invoice was canceled. */
export async function cancellationFor(invoiceId: string): Promise<Date | null> {
  if (!stripe) return null;
  try {
    const inv = await stripe.invoices.retrieve(invoiceId);
    const sub = inv.parent?.subscription_details?.subscription;
    if (!sub) return null;
    const s = typeof sub === "string" ? await stripe.subscriptions.retrieve(sub) : sub;
    return s.canceled_at ? new Date(s.canceled_at * 1000) : null;
  } catch {
    return null;
  }
}

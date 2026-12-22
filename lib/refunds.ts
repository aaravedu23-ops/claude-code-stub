import "server-only";
import type Stripe from "stripe";
import { prisma } from "@/lib/db";
import { stripe } from "@/lib/stripe";

/** A yearly renewal can be refunded this many days after it's charged. */
export const REFUND_WINDOW_DAYS = 7;

/** Reasons a refund can be asked for. "changed_mind" is from the old policy and only shows on old requests. */
export const REFUND_REASONS = ["after_cancel", "double_charge", "yearly_renewal", "other"] as const;
export type RefundReason = (typeof REFUND_REASONS)[number];

export const REASON_LABEL: Record<string, string> = {
  after_cancel: "Charged after canceling",
  double_charge: "Charged twice for the same period",
  yearly_renewal: "Yearly plan renewed",
  other: "Other (says the law requires a refund)",
  changed_mind: "Changed their mind (old policy)",
};
const DAY = 24 * 60 * 60 * 1000;

export type Charge = {
  invoiceId: string;
  paymentIntentId: string;
  amount: number;
  chargedAt: Date;
  /** A yearly plan's charge (paid period longer than ~10 months). */
  yearly: boolean;
  /** The first paid charge on the account (so not a renewal). */
  first: boolean;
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
  // Read further back than 90 days so the very first paid charge is known (a renewal is any charge after it).
  const all = await stripe.invoices.list({
    customer: u.stripeCustomerId,
    status: "paid",
    limit: 36,
    expand: ["data.payments"],
  });
  const paidOldestFirst = all.data.filter((i) => i.amount_paid > 0).sort((a, b) => a.created - b.created);
  const firstId = paidOldestFirst[0]?.id;
  const invoices = { data: all.data.filter((i) => i.created >= since) };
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
        yearly: (() => {
          const p = i.lines.data[0]?.period;
          return !!p && p.end - p.start > 300 * 24 * 60 * 60;
        })(),
        first: i.id === firstId,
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

/** Whether a charge can be refunded as a yearly renewal: a yearly charge that isn't the first, asked within the window. */
export const renewalRefundable = (c: Pick<Charge, "yearly" | "first" | "chargedAt">, at = new Date()) => c.yearly && !c.first && withinWindow(c.chargedAt, at);

/** Another paid charge within 25 days of this one, which is what a double charge looks like. */
export const duplicateOf = (c: Pick<Charge, "invoiceId" | "chargedAt">, all: Pick<Charge, "invoiceId" | "chargedAt">[]) =>
  all.find((o) => o.invoiceId !== c.invoiceId && Math.abs(o.chargedAt.getTime() - c.chargedAt.getTime()) < 25 * DAY) ?? null;

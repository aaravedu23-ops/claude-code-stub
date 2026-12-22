"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isAdmin } from "@/lib/admin";
import { emailRefundApproved, emailRefundDenied, emailRefundReceived, emailRefundToOwner } from "@/lib/billing-emails";
import { prisma } from "@/lib/db";
import { listCharges, REFUND_REASONS, REFUND_WINDOW_DAYS, renewalRefundable } from "@/lib/refunds";
import { requireUser } from "@/lib/session";
import { stripe } from "@/lib/stripe";

type Result = { ok: true } | { ok: false; error: string };

const requestSchema = z.object({
  invoiceId: z.string().min(1, "Pick the charge you want refunded."),
  reason: z.enum(REFUND_REASONS, { message: "Pick a reason." }),
  details: z.string().trim().max(1000, "Keep the details under 1,000 characters.").optional(),
  canceledOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
});

/** A customer asks for a refund of one of their own Stripe charges. */
export async function requestRefund(input: z.input<typeof requestSchema>): Promise<Result> {
  const user = await requireUser();
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { invoiceId, reason, details, canceledOn } = parsed.data;
  if (reason === "after_cancel" && !canceledOn) return { ok: false, error: "Enter the date you canceled." };

  // Proof: the charge must be one of this account's own paid charges, read fresh from Stripe.
  const charge = (await listCharges(user.id)).find((c) => c.invoiceId === invoiceId);
  if (!charge) return { ok: false, error: "That charge isn't on your account." };
  if (charge.request === "pending") return { ok: false, error: "You already asked for a refund of this charge. It's being reviewed." };
  if (charge.request === "approved") return { ok: false, error: "This charge was already refunded." };
  if (reason === "yearly_renewal" && !renewalRefundable(charge)) {
    return { ok: false, error: `Only a yearly plan's renewal can be refunded this way, within ${REFUND_WINDOW_DAYS} days of the charge. See the Refund Policy.` };
  }
  if (reason === "other" && !details) return { ok: false, error: "Tell us which law or situation applies." };

  await prisma.refundRequest.create({
    data: {
      userId: user.id,
      invoiceId,
      paymentIntentId: charge.paymentIntentId,
      amount: charge.amount,
      chargedAt: charge.chargedAt,
      reason,
      details: details || null,
      canceledOn: reason === "after_cancel" ? canceledOn || null : null,
    },
  });
  await emailRefundReceived(user.email, { amount: charge.amount });
  await emailRefundToOwner({ email: user.email, amount: charge.amount, reason });
  revalidatePath("/settings/refund");
  return { ok: true };
}

async function requireAdmin() {
  const user = await requireUser();
  if (!isAdmin(user.email)) throw new Error("Not allowed");
  return user;
}

/** Owner approves: refunds the payment in Stripe, ends the plan, and emails the customer. */
export async function approveRefund(id: string, note?: string): Promise<Result> {
  await requireAdmin();
  if (!stripe) return { ok: false, error: "Stripe isn't set up." };
  const req = await prisma.refundRequest.findUnique({
    where: { id },
    include: { user: { select: { email: true, stripeSubscriptionId: true } } },
  });
  if (!req) return { ok: false, error: "That request no longer exists." };
  if (req.status !== "pending") return { ok: false, error: `This request was already ${req.status}.` };

  let refundId: string;
  try {
    const refund = await stripe.refunds.create(
      { payment_intent: req.paymentIntentId, reason: "requested_by_customer", metadata: { refundRequestId: req.id } },
      { idempotencyKey: `refund-request-${req.id}` },
    );
    refundId = refund.id;
  } catch (err) {
    console.error("Stripe refund failed", err);
    return { ok: false, error: `Stripe couldn't refund it: ${err instanceof Error ? err.message : "unknown error"}` };
  }

  // A refunded customer shouldn't keep a paid plan running.
  if (req.user.stripeSubscriptionId) {
    await stripe.subscriptions
      .cancel(req.user.stripeSubscriptionId, { cancellation_details: { comment: "refund" } })
      .catch((err) => console.error("Couldn't cancel subscription after refund", err));
  }

  await prisma.refundRequest.update({
    where: { id },
    data: { status: "approved", stripeRefundId: refundId, adminNote: note?.trim() || null, decidedAt: new Date() },
  });
  await emailRefundApproved(req.user.email, { amount: req.amount, note });
  revalidatePath("/admin/refunds");
  return { ok: true };
}

/** Owner denies, with a reason the customer will see. */
export async function denyRefund(id: string, note: string): Promise<Result> {
  await requireAdmin();
  const reason = note.trim();
  if (!reason) return { ok: false, error: "Write a short reason. The customer sees it." };
  const req = await prisma.refundRequest.findUnique({ where: { id }, include: { user: { select: { email: true } } } });
  if (!req) return { ok: false, error: "That request no longer exists." };
  if (req.status !== "pending") return { ok: false, error: `This request was already ${req.status}.` };
  await prisma.refundRequest.update({ where: { id }, data: { status: "denied", adminNote: reason, decidedAt: new Date() } });
  await emailRefundDenied(req.user.email, { amount: req.amount, note: reason });
  revalidatePath("/admin/refunds");
  return { ok: true };
}

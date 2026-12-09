import type Stripe from "stripe";
import {
  emailCancellationConfirmed,
  emailPaymentFailed,
  emailPaymentReceived,
  emailPlanEnded,
  emailRenewalReminder,
  emailRenewalResumed,
} from "@/lib/billing-emails";
import { prisma } from "@/lib/db";
import { stripe, syncSubscription } from "@/lib/stripe";

const idOf = (v: string | { id: string } | null | undefined) => (typeof v === "string" ? v : (v?.id ?? null));
const date = (unix: number | null | undefined) => (unix ? new Date(unix * 1000) : null);
const cancelling = (s: Partial<Stripe.Subscription>) => !!s.cancel_at_period_end || !!s.cancel_at;

/**
 * Stripe calls this when a subscription starts, changes, renews, fails to charge or ends.
 * The signature check proves the call really came from Stripe. Each event is handled once,
 * even if Stripe sends it again, so nobody gets the same email twice.
 */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) return new Response("Billing isn't set up.", { status: 503 });

  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Missing signature.", { status: 400 });
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return new Response("Bad signature.", { status: 400 });
  }

  // Claim the event; a second delivery of the same event stops here.
  try {
    await prisma.stripeEvent.create({ data: { id: event.id, type: event.type } });
  } catch {
    return Response.json({ received: true, duplicate: true });
  }

  try {
    await handle(event);
  } catch (err) {
    // Let Stripe retry: release the claim so the retry is handled.
    await prisma.stripeEvent.delete({ where: { id: event.id } }).catch(() => null);
    console.error("Stripe webhook failed", event.type, err);
    return new Response("Handler failed.", { status: 500 });
  }
  return Response.json({ received: true });
}

async function handle(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed": {
      const s = event.data.object;
      const subId = s.mode === "subscription" ? idOf(s.subscription) : null;
      if (subId) await syncSubscription(await stripe!.subscriptions.retrieve(subId));
      break;
    }

    case "customer.subscription.created":
      await syncSubscription(event.data.object);
      break;

    case "customer.subscription.updated": {
      const sub = event.data.object;
      await syncSubscription(sub);
      const before = (event.data.previous_attributes ?? {}) as Partial<Stripe.Subscription>;
      const customerId = idOf(sub.customer)!;
      const periodEnd = date(sub.items.data[0]?.current_period_end);
      const changed = "cancel_at_period_end" in before || "cancel_at" in before;
      if (changed && cancelling(sub) && !cancelling(before)) {
        await emailCancellationConfirmed(customerId, { until: date(sub.cancel_at) ?? periodEnd });
      } else if (changed && !cancelling(sub) && cancelling(before)) {
        await emailRenewalResumed(customerId, { on: periodEnd });
      }
      break;
    }

    case "customer.subscription.deleted": {
      const sub = event.data.object;
      await syncSubscription(sub);
      // A refund approval cancels the plan and already emails the customer about it.
      if (sub.cancellation_details?.comment !== "refund") await emailPlanEnded(idOf(sub.customer)!);
      break;
    }

    case "invoice.paid": {
      const inv = event.data.object;
      const customerId = idOf(inv.customer);
      if (!customerId || inv.amount_paid <= 0) break;
      const line = inv.lines.data[0];
      await emailPaymentReceived(customerId, {
        amount: inv.amount_paid,
        first: inv.billing_reason === "subscription_create",
        periodEnd: date(line?.period?.end),
        invoiceUrl: inv.hosted_invoice_url,
      });
      break;
    }

    case "invoice.payment_failed": {
      const inv = event.data.object;
      const customerId = idOf(inv.customer);
      if (customerId) await emailPaymentFailed(customerId, { amount: inv.amount_due, nextTry: date(inv.next_payment_attempt) });
      break;
    }

    case "invoice.upcoming": {
      // Renewal reminders go to yearly plans (some states require one before a yearly plan renews).
      const inv = event.data.object;
      const customerId = idOf(inv.customer);
      if (!customerId) break;
      const u = await prisma.user.findUnique({ where: { stripeCustomerId: customerId }, select: { planInterval: true, planCancelAtEnd: true } });
      if (u?.planInterval === "year" && !u.planCancelAtEnd) {
        await emailRenewalReminder(customerId, { amount: inv.amount_due, on: date(inv.next_payment_attempt) });
      }
      break;
    }
  }
}

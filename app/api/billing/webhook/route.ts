import type Stripe from "stripe";
import {
  emailCancellationConfirmed,
  emailPaymentFailed,
  emailPaymentReceived,
  emailPlanEnded,
  emailRenewalResumed,
  emailTrialEnding,
} from "@/lib/billing-emails";
import { prisma } from "@/lib/db";
import { LAUNCH_YEAR } from "@/lib/plan";
import { stripe, syncCustomer } from "@/lib/stripe";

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
      const customerId = s.mode === "subscription" ? idOf(s.customer) : null;
      if (customerId) await syncCustomer(customerId);
      break;
    }

    case "customer.subscription.created":
      await syncCustomer(idOf(event.data.object.customer)!);
      break;

    case "customer.subscription.updated": {
      const sub = event.data.object;
      await syncCustomer(idOf(sub.customer)!);
      const before = (event.data.previous_attributes ?? {}) as Partial<Stripe.Subscription>;
      const customerId = idOf(sub.customer)!;
      const periodEnd = date(sub.items.data[0]?.current_period_end);
      const changed = "cancel_at_period_end" in before || "cancel_at" in before;
      // Our own update applying "auto-renew off" from checkout changes metadata too: no "you canceled" email for that.
      const fromCheckout = "metadata" in before && sub.metadata?.auto_renew === "applied";
      if (changed && cancelling(sub) && !cancelling(before) && !fromCheckout) {
        await emailCancellationConfirmed(customerId, { until: date(sub.cancel_at) ?? periodEnd });
      } else if (changed && !cancelling(sub) && cancelling(before)) {
        await emailRenewalResumed(customerId, { on: periodEnd });
      }
      break;
    }

    case "customer.subscription.deleted": {
      const sub = event.data.object;
      await syncCustomer(idOf(sub.customer)!);
      // A refund approval cancels the plan and already emails the customer about it.
      if (sub.cancellation_details?.comment !== "refund") await emailPlanEnded(idOf(sub.customer)!);
      break;
    }

    case "invoice.paid": {
      const inv = event.data.object;
      const customerId = idOf(inv.customer);
      if (!customerId || inv.amount_paid <= 0) break;
      const line = inv.lines.data[0];
      // After a free trial the first real charge is a "cycle" invoice, so count earlier paid invoices instead.
      const earlier = await stripe!.invoices.list({ customer: customerId, status: "paid", limit: 10 });
      const first = !earlier.data.some((i) => i.id !== inv.id && i.amount_paid > 0);
      await emailPaymentReceived(customerId, {
        amount: inv.amount_paid,
        first,
        periodEnd: date(line?.period?.end),
        invoiceUrl: inv.hosted_invoice_url,
      });
      break;
    }

    case "customer.subscription.trial_will_end": {
      const sub = event.data.object;
      if (!sub.trial_end || cancelling(sub)) break;
      const price = sub.items.data[0]?.price;
      const firstYear = price?.recurring?.interval === "year" && (sub.discounts?.length ?? 0) > 0;
      await emailTrialEnding(idOf(sub.customer)!, {
        on: new Date(sub.trial_end * 1000),
        amount: firstYear ? LAUNCH_YEAR.cents : (price?.unit_amount ?? 0),
        interval: price?.recurring?.interval,
        firstYear,
      });
      break;
    }

    case "invoice.payment_failed": {
      const inv = event.data.object;
      const customerId = idOf(inv.customer);
      if (customerId) await emailPaymentFailed(customerId, { amount: inv.amount_due, nextTry: date(inv.next_payment_attempt) });
      break;
    }

  }
}

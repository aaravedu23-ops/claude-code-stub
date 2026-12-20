import { z } from "zod";
import { appUrl } from "@/lib/app-url";
import { prisma } from "@/lib/db";
import { getPlan } from "@/lib/plan";
import { getSession } from "@/lib/session";
import { billingEnabled, hasOpenSubscription, priceIds, stripe } from "@/lib/stripe";

const body = z.object({ interval: z.enum(["month", "year"]), from: z.enum(["welcome", "upgrade"]).default("upgrade") });

/** Starts a Stripe Checkout for Stub Plus and returns the URL to send the browser to. */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (!billingEnabled || !stripe) return Response.json({ error: "Payments aren't set up yet. Try again soon." }, { status: 503 });

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Pick monthly or yearly." }, { status: 400 });

  const plan = await getPlan(session.user.id);
  if (plan.plus) return Response.json({ error: "You already have Stub Plus." }, { status: 409 });

  const user = await prisma.user.findUniqueOrThrow({ where: { id: session.user.id }, select: { email: true, name: true, stripeCustomerId: true } });
  let customerId = user.stripeCustomerId;
  if (!customerId) {
    // Same key for a double click, so Stripe hands back one customer, not two.
    const customer = await stripe.customers.create(
      { email: user.email, name: user.name, metadata: { userId: session.user.id } },
      { idempotencyKey: `customer:${session.user.id}` },
    );
    customerId = customer.id;
    await prisma.user.update({ where: { id: session.user.id }, data: { stripeCustomerId: customerId } });
  }

  // A failing or unfinished subscription is fixed on the billing page, not paid for twice.
  if (user.stripeCustomerId && (await hasOpenSubscription(customerId))) {
    return Response.json({ error: "You already have a Stub Plus subscription. Open Manage billing in Settings to update your card.", manage: true }, { status: 409 });
  }

  const base = appUrl();
  const back = parsed.data.from === "welcome" ? "/welcome" : "/plus";
  const checkout = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    client_reference_id: session.user.id,
    line_items: [{ price: priceIds[parsed.data.interval]!, quantity: 1 }],
    allow_promotion_codes: true,
    success_url: `${base}/settings?plus=welcome`,
    cancel_url: `${base}${back}`,
  });
  return Response.json({ url: checkout.url });
}

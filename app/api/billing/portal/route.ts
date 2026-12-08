import { appUrl } from "@/lib/app-url";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { stripe } from "@/lib/stripe";

/** Opens Stripe's billing page, where people change plan, update their card or cancel. */
export async function POST() {
  const session = await getSession();
  if (!session) return Response.json({ error: "Sign in first." }, { status: 401 });
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { stripeCustomerId: true } });
  if (!stripe || !user?.stripeCustomerId) return Response.json({ error: "There's no billing to manage on this account." }, { status: 404 });
  const portal = await stripe.billingPortal.sessions.create({ customer: user.stripeCustomerId, return_url: `${appUrl()}/settings` });
  return Response.json({ url: portal.url });
}

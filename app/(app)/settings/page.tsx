import { Sparkles, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageBody, PageHeader } from "@/components/stub/page-header";
import { ManageBillingButton } from "@/components/stub/plan-picker";
import { buttonVariants } from "@/components/ui/button";
import { isAdmin } from "@/lib/admin";
import { SettingsForm } from "@/components/stub/settings-form";
import { prisma } from "@/lib/db";
import { emailEnabled } from "@/lib/email";
import { getPlan, type Plan } from "@/lib/plan";
import { requireUser } from "@/lib/session";
import { billingEnabled, stripe, syncCustomer } from "@/lib/stripe";

export const metadata: Metadata = { title: "Settings" };

const day = (d: Date) => d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const user = await requireUser();
  const { plus: justPaid } = await searchParams;

  let plan = await getPlan(user.id);
  // Back from Stripe checkout: pull the subscription now instead of waiting for the webhook.
  if (justPaid === "welcome" && !plan.plus && stripe) {
    const u = await prisma.user.findUnique({ where: { id: user.id }, select: { stripeCustomerId: true } });
    if (u?.stripeCustomerId) {
      await syncCustomer(u.stripeCustomerId).catch(() => null);
      plan = await getPlan(user.id);
    }
  }

  const [settings, accounts] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, select: { name: true, monthlyEmails: true } }),
    prisma.account.findMany({ where: { userId: user.id }, select: { providerId: true } }),
  ]);

  return (
    <PageBody>
      <div className="max-w-2xl">
      <PageHeader
        title="Settings"
        actions={
          isAdmin(user.email) ? (
            <Link href="/admin" className={buttonVariants({ variant: "outline", className: "bg-card" })}>
              <Users />
              See all users
            </Link>
          ) : null
        }
      />
      {justPaid === "welcome" && plan.paid ? (
        <p className="mb-6 rounded-xl border border-primary/20 bg-carbon-wash px-4 py-3 text-sm">
          Welcome to Stub Plus! Every Plus feature is unlocked.
        </p>
      ) : null}
      <PlanSection plan={plan} />
      <SettingsForm
        name={settings?.name ?? ""}
        email={user.email}
        monthlyEmails={settings?.monthlyEmails ?? true}
        signInMethods={accounts.map((a) => (a.providerId === "google" ? "Google" : "Email and password"))}
        emailConfigured={emailEnabled}
      />
      </div>
    </PageBody>
  );
}

function PlanSection({ plan }: { plan: Plan }) {
  let title: string;
  let detail: string;
  if (plan.founder) {
    title = "Stub Plus · Founding member";
    detail = "You're one of Stub's first 50 users, so Plus is free for as long as Stub runs.";
  } else if (plan.paid) {
    title = `Stub Plus · ${plan.interval === "year" ? "$40 a year" : "$4 a month"}`;
    detail = plan.periodEnd
      ? plan.cancelAtEnd
        ? `Canceled. You keep Plus until ${day(plan.periodEnd)}.`
        : `Renews ${day(plan.periodEnd)}.`
      : "Active.";
  } else {
    title = "Free";
    detail = billingEnabled
      ? "Upgrade for AI receipt scanning, AI statement reading, budgets, exports and help chat."
      : "Stub Plus is coming soon: AI receipt scanning, AI statement reading, budgets, exports and help chat.";
  }

  return (
    <section className="mb-8 rounded-2xl border bg-card p-5">
      <p className="text-xs font-medium text-muted-foreground">Your plan</p>
      <p className="mt-1 flex items-center gap-2 text-lg font-medium">
        {plan.plus ? <Sparkles className="size-4 text-primary" /> : null}
        {title}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
      <div className="mt-4 flex flex-wrap items-start gap-3">
        {plan.plus && !plan.founder && plan.hasCustomer ? (
          <ManageBillingButton />
        ) : !plan.plus ? (
          <Link href="/plus" className={buttonVariants()}>
            <Sparkles />
            {billingEnabled ? "Upgrade to Stub Plus" : "See what's in Plus"}
          </Link>
        ) : null}
        {plan.hasCustomer ? (
          <Link href="/settings/refund" className="inline-flex h-9 items-center text-sm text-muted-foreground underline underline-offset-2">
            Request a refund
          </Link>
        ) : null}
      </div>
    </section>
  );
}

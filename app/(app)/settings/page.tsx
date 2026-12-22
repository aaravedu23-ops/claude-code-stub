import { Gift, Sparkles, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageBody, PageHeader } from "@/components/stub/page-header";
import { InviteLink } from "@/components/stub/invite";
import { ManageBillingButton } from "@/components/stub/plan-picker";
import { buttonVariants } from "@/components/ui/button";
import { isAdmin } from "@/lib/admin";
import { SettingsForm } from "@/components/stub/settings-form";
import { prisma } from "@/lib/db";
import { emailEnabled } from "@/lib/email";
import { getInviteCode, inviteUrl } from "@/lib/invites";
import { getPlan, MAX_INVITE_REWARDS, type Plan } from "@/lib/plan";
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

  const [settings, accounts, inviteCode, invited] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, select: { name: true, monthlyEmails: true, inviteRewards: true } }),
    prisma.account.findMany({ where: { userId: user.id }, select: { providerId: true } }),
    getInviteCode(user.id),
    prisma.user.count({ where: { invitedById: user.id } }),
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
          {plan.trial ? "Your free trial of Stub Plus has started. Every Plus feature is unlocked." : "Welcome to Stub Plus! Every Plus feature is unlocked."}
        </p>
      ) : null}
      <PlanSection plan={plan} />
      <InviteSection url={inviteUrl(inviteCode)} plan={plan} invited={invited} rewards={settings?.inviteRewards ?? 0} />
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
  } else if (plan.trial) {
    title = "Stub Plus · Free trial";
    detail = plan.periodEnd
      ? plan.cancelAtEnd
        ? `Canceled. You keep Plus until ${day(plan.periodEnd)} and won't be charged.`
        : `Free until ${day(plan.periodEnd)}. Then ${plan.interval === "year" ? "$30 for your first year" : "$4 a month"}, unless you cancel before then.`
      : "Free trial.";
  } else if (plan.paid) {
    title = `Stub Plus · ${plan.interval === "year" ? "Yearly" : "$4 a month"}`;
    detail = plan.periodEnd
      ? plan.cancelAtEnd
        ? `Canceled. You keep Plus until ${day(plan.periodEnd)}.`
        : `Renews ${day(plan.periodEnd)}.`
      : "Active.";
  } else if (plan.bonusUntil) {
    title = "Stub Plus · Free month from an invite";
    detail = `Plus is free until ${day(plan.bonusUntil)}. After that you're back on Free, unless you upgrade.`;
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
        {plan.paid && plan.hasCustomer ? (
          <ManageBillingButton />
        ) : !plan.founder && !plan.paid ? (
          <Link href="/plus" className={buttonVariants()}>
            <Sparkles />
            {!billingEnabled ? "See what's in Plus" : plan.trialEligible ? "Try Stub Plus free for 7 days" : "Upgrade to Stub Plus"}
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

function InviteSection({ url, plan, invited, rewards }: { url: string; plan: Plan; invited: number; rewards: number }) {
  const lead = plan.founder
    ? "Give a friend a month of Stub Plus free. You already have Plus for life, so this one's all theirs."
    : plan.paid
      ? `Give a friend a month of Stub Plus free. When they sign up, you get $4 off your next bill (up to ${MAX_INVITE_REWARDS} friends).`
      : `Give a friend a month of Stub Plus free, and get a free month yourself when they sign up (up to ${MAX_INVITE_REWARDS} friends).`;
  return (
    <section id="invite" className="mb-8 scroll-mt-20 rounded-2xl border bg-card p-5">
      <p className="flex items-center gap-2 text-lg font-medium">
        <Gift className="size-4 text-primary" />
        Invite friends
      </p>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">{lead}</p>
      <InviteLink url={url} />
      {invited > 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          {invited === 1 ? "1 friend has" : `${invited} friends have`} joined with your link
          {!plan.founder && rewards > 0 ? `, earning you ${rewards === 1 ? "1 free month" : `${rewards} free months`}` : ""}.
        </p>
      ) : null}
    </section>
  );
}

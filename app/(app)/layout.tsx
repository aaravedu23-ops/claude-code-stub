import { AppNav } from "@/components/stub/app-nav";
import { ExpenseSheetProvider } from "@/components/stub/expense-sheet";
import { HelpChat } from "@/components/stub/help-chat";
import { PlanReminder, planReminder } from "@/components/stub/plan-reminder";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ClaimInvite } from "@/components/stub/invite";
import { INVITE_COOKIE } from "@/lib/invites";
import { prisma } from "@/lib/db";
import { billingEnabled } from "@/lib/stripe";
import { getPlan } from "@/lib/plan";
import { ensureDefaults, requireUser } from "@/lib/session";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  await ensureDefaults(user.id);
  const plan = await getPlan(user.id);
  // New accounts pick Free or Plus first (Google sign-ups land here straight from Google).
  if (!plan.planChosen) redirect("/welcome");

  const [categories, cards, merchants] = await Promise.all([
    prisma.category.findMany({
      where: { userId: user.id, archived: false },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, color: true, icon: true, budget: true },
    }),
    prisma.paymentCard.findMany({
      where: { userId: user.id, archived: false },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        nickname: true,
        issuer: true,
        network: true,
        last4: true,
        color: true,
        holderName: true,
        expMonth: true,
        expYear: true,
      },
    }),
    prisma.transaction.findMany({
      where: { userId: user.id },
      distinct: ["merchant"],
      orderBy: { date: "desc" },
      take: 60,
      select: { merchant: true, categoryId: true },
    }),
  ]);

  // Help chat costs money per question, so it stays off until HELP_CHAT=on is set (plus an Anthropic key).
  // It's also a Stub Plus feature.
  const helpEnabled = plan.plus && process.env.HELP_CHAT === "on" && !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

  const reminder = planReminder(plan);

  return (
    <ExpenseSheetProvider categories={categories} cards={cards} merchants={merchants.map((m) => ({ name: m.merchant, categoryId: m.categoryId }))}>
      <div className="flex min-h-full flex-1">
        <AppNav
          user={{ name: user.name, email: user.email, image: user.image ?? null }}
          helpEnabled={helpEnabled}
          plus={plan.plus}
          billing={billingEnabled}
          trial={plan.trialEligible}
        />
        <main className="min-w-0 flex-1 pt-14 pb-24 md:pt-0 md:pb-0">
          {reminder ? <PlanReminder text={reminder} /> : null}
          {children}
        </main>
      </div>
      {helpEnabled ? <HelpChat /> : null}
      {(await cookies()).has(INVITE_COOKIE) ? <ClaimInvite /> : null}
    </ExpenseSheetProvider>
  );
}

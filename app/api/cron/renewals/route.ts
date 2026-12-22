import { emailPlanEnding, emailRenewalReminder } from "@/lib/billing-emails";
import { prisma } from "@/lib/db";
import { PRICES } from "@/lib/plan";

const DAY = 24 * 60 * 60 * 1000;
/** How many days before renewal each plan gets its reminder. */
const LEAD_DAYS = { month: 3, year: 30 } as const;
/** Days before a plan that won't renew ends that its owner gets a heads-up. */
const ENDING_LEAD_DAYS = 3;

/**
 * Runs once a day (vercel.json). Emails everyone whose paid plan renews soon:
 * monthly plans 3 days ahead, yearly plans 30 days ahead (California asks for
 * 15 to 45 days on yearly plans). Each renewal date gets one email, even if the
 * job runs twice. Plans set to cancel and founders (who never pay) are skipped.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = Date.now();
  let sent = 0;
  const failed: string[] = [];

  for (const interval of ["month", "year"] as const) {
    const users = await prisma.user.findMany({
      where: {
        planInterval: interval,
        // Trials get their own email from Stripe's trial_will_end event instead.
        subscriptionStatus: "active",
        planCancelAtEnd: false,
        planPeriodEnd: { gt: new Date(now), lte: new Date(now + LEAD_DAYS[interval] * DAY) },
      },
      select: { id: true, email: true, planPeriodEnd: true, renewalRemindedFor: true },
    });

    for (const u of users) {
      const on = u.planPeriodEnd!;
      if (u.renewalRemindedFor?.getTime() === on.getTime()) continue;
      try {
        // Mark first so a retry never double-sends; emails log their own failures.
        await prisma.user.update({ where: { id: u.id }, data: { renewalRemindedFor: on } });
        await emailRenewalReminder(u.email, { amount: PRICES[interval].cents, on, interval });
        sent++;
      } catch (e) {
        failed.push(u.id);
        console.error(`Renewal reminder for ${u.id} failed`, e);
      }
    }
  }

  // Plans (and trials) set not to renew: a heads-up 3 days before Plus ends.
  const ending = await prisma.user.findMany({
    where: {
      subscriptionStatus: { in: ["active", "trialing"] },
      planCancelAtEnd: true,
      planPeriodEnd: { gt: new Date(now), lte: new Date(now + ENDING_LEAD_DAYS * DAY) },
    },
    select: { id: true, email: true, planPeriodEnd: true, endRemindedFor: true, subscriptionStatus: true },
  });
  for (const u of ending) {
    const on = u.planPeriodEnd!;
    if (u.endRemindedFor?.getTime() === on.getTime()) continue;
    try {
      await prisma.user.update({ where: { id: u.id }, data: { endRemindedFor: on } });
      await emailPlanEnding(u.email, { on, trial: u.subscriptionStatus === "trialing" });
      sent++;
    } catch (e) {
      failed.push(u.id);
      console.error(`Plan-ending reminder for ${u.id} failed`, e);
    }
  }

  return Response.json({ sent, failed });
}

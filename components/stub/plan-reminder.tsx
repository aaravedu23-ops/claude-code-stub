import { CalendarClock } from "lucide-react";
import Link from "next/link";
import type { Plan } from "@/lib/plan";

const DAY = 24 * 60 * 60 * 1000;
const day = (d: Date) => d.toLocaleDateString("en-US", { month: "long", day: "numeric" });
const soon = (d: Date | null, days: number): d is Date => !!d && d.getTime() > Date.now() && d.getTime() - Date.now() <= days * DAY;

/** What the plan reminder should say right now, or null. Trials and renewals 3 days out, endings 7 days out. */
export function planReminder(plan: Plan): string | null {
  if (plan.founder) return null;
  if (plan.trial && soon(plan.periodEnd, 3)) {
    return plan.cancelAtEnd
      ? `Your free trial ends on ${day(plan.periodEnd)}. It won't renew, so you won't be charged.`
      : `Your free trial ends on ${day(plan.periodEnd)}. Then your ${plan.interval === "year" ? "yearly" : "monthly"} plan starts and your card is charged.`;
  }
  if (plan.paid && plan.cancelAtEnd && soon(plan.periodEnd, 7)) return `Stub Plus ends on ${day(plan.periodEnd)}. Turn renewal back on in Settings to keep it.`;
  if (plan.paid && !plan.cancelAtEnd && soon(plan.periodEnd, 3)) {
    return `Stub Plus renews on ${day(plan.periodEnd)} for ${plan.interval === "year" ? "$40 a year" : "$4 a month"}.`;
  }
  if (!plan.paid && soon(plan.bonusUntil, 2)) return `Your free Plus from an invite ends on ${day(plan.bonusUntil)}.`;
  return null;
}

export function PlanReminder({ text }: { text: string }) {
  return (
    <div className="flex items-center justify-center gap-2 border-b bg-carbon-wash/60 px-4 py-2 text-center text-sm">
      <CalendarClock className="size-4 shrink-0 text-primary" />
      <span>
        {text}{" "}
        <Link href="/settings" className="font-medium text-primary underline underline-offset-2">
          Manage plan
        </Link>
      </span>
    </div>
  );
}

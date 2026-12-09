import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageBody, PageHeader } from "@/components/stub/page-header";
import { isAdmin } from "@/lib/admin";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Users", robots: { index: false, follow: false } };

const DAY = 24 * 60 * 60 * 1000;
const when = (d: Date | null) =>
  d ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" }) : "Never";
const ago = (d: Date | null, now: number) => {
  if (!d) return "Never";
  const days = Math.floor((now - d.getTime()) / DAY);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago`;
};

async function loadUsers() {
  const [users, lastSeen, counts] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, email: true, createdAt: true, founder: true, subscriptionStatus: true, planInterval: true, accounts: { select: { providerId: true } } },
    }),
    prisma.session.groupBy({ by: ["userId"], _max: { updatedAt: true } }),
    prisma.transaction.groupBy({ by: ["userId", "source"], _count: { _all: true } }),
  ]);

  const seen = new Map(lastSeen.map((s) => [s.userId, s._max.updatedAt]));
  const tally = new Map<string, { total: number; statement: number; receipt: number }>();
  for (const c of counts) {
    const t = tally.get(c.userId) ?? { total: 0, statement: 0, receipt: 0 };
    t.total += c._count._all;
    if (c.source === "statement") t.statement += c._count._all;
    if (c.source === "receipt") t.receipt += c._count._all;
    tally.set(c.userId, t);
  }

  const now = Date.now();
  const newThisWeek = users.filter((u) => now - u.createdAt.getTime() < 7 * DAY).length;
  const activeThisWeek = users.filter((u) => {
    const s = seen.get(u.id);
    return s && now - s.getTime() < 7 * DAY;
  }).length;
  const usedIt = users.filter((u) => (tally.get(u.id)?.total ?? 0) > 0).length;
  const paying = users.filter((u) => u.subscriptionStatus === "active" || u.subscriptionStatus === "trialing" || u.subscriptionStatus === "past_due");
  // Monthly revenue: yearly plans count as $40 / 12.
  const mrr = paying.reduce((s, u) => s + (u.planInterval === "year" ? 4000 / 12 : 400), 0);
  return { users, seen, tally, now, newThisWeek, activeThisWeek, usedIt, paying: paying.length, mrr };
}

/** Owner-only list of everyone who has signed up. Anyone else gets a 404, so the page doesn't reveal it exists. */
export default async function AdminPage() {
  const me = await requireUser();
  if (!isAdmin(me.email)) notFound();
  const [{ users, seen, tally, now, newThisWeek, activeThisWeek, usedIt, paying, mrr }, pendingRefunds] = await Promise.all([
    loadUsers(),
    prisma.refundRequest.count({ where: { status: "pending" } }),
  ]);

  return (
    <PageBody>
      <PageHeader
        title="Users"
        description="Everyone who has signed up for Stub, newest first. Only you can see this page."
        actions={
          <Link href="/admin/refunds" className="inline-flex h-9 items-center rounded-lg border bg-card px-3.5 text-sm font-medium hover:bg-muted">
            Refund requests{pendingRefunds ? ` (${pendingRefunds} waiting)` : ""}
          </Link>
        }
      />

      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          ["Total users", users.length, "Goal: 50"],
          ["New this week", newThisWeek, "Signed up in the last 7 days"],
          ["Active this week", activeThisWeek, "Signed in in the last 7 days"],
          ["Added an expense", usedIt, `${users.length ? Math.round((usedIt / users.length) * 100) : 0}% of users`],
          ["Paying for Plus", paying, `About ${(mrr / 100).toFixed(2)} a month`],
        ].map(([label, value, hint]) => (
          <div key={label} className="rounded-2xl border bg-card p-4">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="num mt-1 text-3xl">{value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
          </div>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="border-b text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">User</th>
              <th className="px-4 py-3 font-medium">Signed up</th>
              <th className="px-4 py-3 font-medium">Last active</th>
              <th className="px-4 py-3 font-medium">Signs in with</th>
              <th className="px-4 py-3 font-medium">Plan</th>
              <th className="px-4 py-3 text-right font-medium">Expenses</th>
              <th className="px-4 py-3 text-right font-medium">From statements</th>
              <th className="px-4 py-3 text-right font-medium">From receipts</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const t = tally.get(u.id) ?? { total: 0, statement: 0, receipt: 0 };
              return (
                <tr key={u.id} className="border-b last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium">{u.name || "No name"}</p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">{when(u.createdAt)}</td>
                  <td className="px-4 py-3">{ago(seen.get(u.id) ?? null, now)}</td>
                  <td className="px-4 py-3">{u.accounts.some((a) => a.providerId === "google") ? "Google" : "Email"}</td>
                  <td className="px-4 py-3">
                    {u.founder ? "Founder" : u.subscriptionStatus && u.subscriptionStatus !== "canceled" ? `Plus (${u.planInterval === "year" ? "yearly" : "monthly"})` : "Free"}
                  </td>
                  <td className="num px-4 py-3 text-right">{t.total}</td>
                  <td className="num px-4 py-3 text-right">{t.statement}</td>
                  <td className="num px-4 py-3 text-right">{t.receipt}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </PageBody>
  );
}

import { appUrl } from "@/lib/app-url";
import { prisma } from "@/lib/db";
import { monthKey, monthRange, parseMonthKey } from "@/lib/format";
import { isPlus } from "@/lib/plan";
import { getSession } from "@/lib/session";

const cell = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const dollars = (cents: number) => (cents / 100).toFixed(2);

/** Stub Plus: downloads one month of expenses as a CSV for Excel or Google Sheets. */
export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return Response.redirect(new URL("/sign-in", appUrl()), 303);
  if (!(await isPlus(session.user.id))) return Response.redirect(new URL("/plus?feature=export", appUrl()), 303);

  const month = parseMonthKey(new URL(request.url).searchParams.get("month"));
  const { from, to } = monthRange(month);
  const txns = await prisma.transaction.findMany({
    where: { userId: session.user.id, date: { gte: from, lt: to } },
    orderBy: { date: "asc" },
    select: { date: true, merchant: true, kind: true, amount: true, note: true, source: true, category: { select: { name: true } }, card: { select: { nickname: true, last4: true } } },
  });

  const rows = [
    ["Date", "Store", "Category", "Card", "Type", "Amount", "Note", "Added from"],
    ...txns.map((t) => [
      t.date.toISOString().slice(0, 10),
      t.merchant,
      t.category?.name ?? "",
      t.card ? `${t.card.nickname} (${t.card.last4})` : "",
      t.kind === "refund" ? "Return" : "Purchase",
      t.kind === "refund" ? `-${dollars(t.amount)}` : dollars(t.amount),
      t.note ?? "",
      t.source,
    ]),
  ];
  const csv = "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="stub-expenses-${monthKey(month)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

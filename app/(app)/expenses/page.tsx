import { Download, FileUp, Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ExpenseFilters } from "@/components/stub/expense-filters";
import { RememberMonth } from "@/components/stub/remember-month";
import { AddExpenseButton, ScanReceiptButton } from "@/components/stub/expense-sheet";
import { MonthSwitcher, PageBody, PageHeader, Panel } from "@/components/stub/page-header";
import { TxnList } from "@/components/stub/txn-list";
import { buttonVariants } from "@/components/ui/button";
import { prisma } from "@/lib/db";
import { dayLabel, money, monthKey, monthLabel, parseMonthKey } from "@/lib/format";
import { findPossibleDuplicates, listMonthTxns, type ListedTxn } from "@/lib/queries";
import { isPlus } from "@/lib/plan";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Expenses" };

const str = (v: string | string[] | undefined) => (typeof v === "string" && v ? v : undefined);

export default async function ExpensesPage({ searchParams }: PageProps<"/expenses">) {
  const user = await requireUser();
  const sp = await searchParams;
  const month = parseMonthKey(str(sp.month));
  const show = str(sp.show);
  const sortParam = str(sp.sort);
  // Oldest first is the default; "newest" and "amount" are the other choices.
  const sort = sortParam === "amount" || sortParam === "newest" ? sortParam : undefined;
  const filters = {
    q: str(sp.q),
    categoryId: str(sp.category),
    cardId: str(sp.card),
    kind: str(sp.kind),
    source: show && show !== "dupes" ? show : undefined,
  };

  const [listed, dupes, categories, cards, plus] = await Promise.all([
    listMonthTxns(user.id, month, filters),
    findPossibleDuplicates(user.id, month),
    prisma.category.findMany({
      where: { userId: user.id, archived: false },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, color: true, icon: true, budget: true },
    }),
    prisma.paymentCard.findMany({
      where: { userId: user.id, archived: false },
      orderBy: { createdAt: "asc" },
      select: { id: true, nickname: true, issuer: true, network: true, last4: true, color: true, holderName: true, expMonth: true, expYear: true },
    }),
    isPlus(user.id),
  ]);

  // Mark likely double entries, and narrow to them when asked.
  let txns = listed.map((t) => (dupes.has(t.edit.id) ? { ...t, row: { ...t.row, possibleDuplicate: true } } : t));
  if (show === "dupes") txns = txns.filter((t) => t.row.possibleDuplicate);
  if (sort === "amount") txns = [...txns].sort((a, b) => b.edit.amount - a.edit.amount);
  // The list arrives newest first; reversed, days and entries run from the 1st onward.
  if (!sort) txns = [...txns].reverse();
  const monthDupes = listed.filter((t) => dupes.has(t.edit.id)).length;
  const anyFilter = Object.values(filters).some(Boolean) || !!show;

  const spent = txns.filter((t) => t.edit.kind === "purchase").reduce((s, t) => s + t.edit.amount, 0);
  const back = txns.filter((t) => t.edit.kind === "refund").reduce((s, t) => s + t.edit.amount, 0);

  const days = new Map<string, ListedTxn[]>();
  for (const t of txns) {
    const key = t.edit.date;
    days.set(key, [...(days.get(key) ?? []), t]);
  }

  return (
    <PageBody>
      <PageHeader
        title="Expenses"
        description={
          txns.length
            ? `${txns.length} ${txns.length === 1 ? "entry" : "entries"} in ${monthLabel(month)}: ${money(spent)} spent${back ? `, ${money(back)} back` : ""}.`
            : undefined
        }
        actions={
          <>
            <Link href="/import" className={buttonVariants({ variant: "outline", className: "bg-card" })}>
              <FileUp />
              Import statement
            </Link>
            <a
              href={plus ? `/api/export?month=${monthKey(month)}` : "/plus?feature=export"}
              className={buttonVariants({ variant: "outline", className: "bg-card" })}
              {...(plus ? { download: true } : {})}
            >
              {plus ? <Download /> : <Lock />}
              Export
            </a>
            <ScanReceiptButton />
            <AddExpenseButton />
          </>
        }
      >
        <MonthSwitcher
          month={month}
          basePath="/expenses"
          params={{ q: filters.q, category: filters.categoryId, card: filters.cardId, kind: filters.kind, show, sort }}
        />
      </PageHeader>

      <Suspense>
        <ExpenseFilters categories={categories} cards={cards} />
        <RememberMonth shown={monthKey(month)} />
      </Suspense>

      {monthDupes > 0 && show !== "dupes" ? (
        <p className="mb-6 rounded-xl border border-warn/20 bg-warn-wash px-4 py-3 text-sm text-warn">
          {monthDupes} {monthDupes === 1 ? "entry looks" : "entries look"} like {monthDupes === 1 ? "it was" : "they were"} added twice
          (for example by hand and again from a statement), which makes the month&apos;s total too high.{" "}
          <Link
            href={`/expenses?${new URLSearchParams({ ...(str(sp.month) ? { month: str(sp.month)! } : {}), show: "dupes" }).toString()}`}
            className="font-medium underline underline-offset-2"
          >
            Review them
          </Link>
        </p>
      ) : null}

      {txns.length === 0 ? (
        <Panel>
          <div className="py-10 text-center">
            <p className="font-medium">
              {anyFilter ? "Nothing matches these filters." : `No expenses in ${monthLabel(month)} yet.`}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {anyFilter
                ? "Try another month or clear the filters."
                : "Scan a receipt, add one by hand, or import a bank statement and it will show up here."}
            </p>
          </div>
        </Panel>
      ) : sort === "amount" ? (
        <div className="rounded-2xl border bg-card px-4 shadow-raise md:px-5">
          <TxnList txns={txns} />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {[...days.entries()].map(([day, list]) => {
            const net = list.reduce((s, t) => s + (t.edit.kind === "refund" ? -t.edit.amount : t.edit.amount), 0);
            return (
              <section key={day} aria-labelledby={`day-${day}`}>
                <div className="mb-1 flex items-baseline justify-between px-1">
                  <h2 id={`day-${day}`} className="font-sans text-sm font-medium tracking-normal text-muted-foreground">
                    {dayLabel(new Date(`${day}T12:00`))}
                  </h2>
                  <span className="num text-sm text-muted-foreground">{money(net)}</span>
                </div>
                <div className="rounded-2xl border bg-card px-4 shadow-raise md:px-5">
                  <TxnList txns={list} hideDate />
                </div>
              </section>
            );
          })}
        </div>
      )}
    </PageBody>
  );
}

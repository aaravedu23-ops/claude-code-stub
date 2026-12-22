import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageBody, PageHeader } from "@/components/stub/page-header";
import { RefundReview } from "@/components/stub/refund-review";
import { isAdmin } from "@/lib/admin";
import { prisma } from "@/lib/db";
import { cancellationFor, daysBetween, duplicateOf, listCharges, REASON_LABEL, REFUND_WINDOW_DAYS, renewalRefundable, type Charge } from "@/lib/refunds";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Refund requests", robots: { index: false, follow: false } };

const money = (c: number) => `$${(c / 100).toFixed(2)}`;
const day = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" });

/** Owner-only: review refund claims and approve them straight into Stripe. Everyone else gets a 404. */
export default async function RefundRequestsPage() {
  const me = await requireUser();
  if (!isAdmin(me.email)) notFound();

  const requests = await prisma.refundRequest.findMany({
    orderBy: [{ status: "desc" }, { createdAt: "desc" }],
    take: 100,
    include: { user: { select: { id: true, email: true, name: true } } },
  });
  const pending = requests.filter((r) => r.status === "pending");
  const done = requests.filter((r) => r.status !== "pending");

  // For "charged after canceling" claims, look up what Stripe says.
  const stripeCancel = new Map<string, Date | null>();
  await Promise.all(
    pending.filter((r) => r.reason === "after_cancel").map(async (r) => stripeCancel.set(r.id, await cancellationFor(r.invoiceId))),
  );

  // For double-charge and yearly-renewal claims, read the customer's charges from Stripe.
  const chargesFor = new Map<string, Charge[]>();
  await Promise.all(
    [...new Set(pending.filter((r) => r.reason === "double_charge" || r.reason === "yearly_renewal").map((r) => r.user.id))].map(async (id) =>
      chargesFor.set(id, await listCharges(id).catch(() => [])),
    ),
  );

  return (
    <PageBody className="max-w-3xl">
      <PageHeader
        title="Refund requests"
        description="Approving refunds the charge in Stripe, cancels the customer's Plus plan and emails them. Only you can see this page."
        actions={
          <Link href="/admin" className="text-sm font-medium text-primary underline underline-offset-2">
            Back to users
          </Link>
        }
      />

      <h2 className="mb-3 text-xl">Waiting for you ({pending.length})</h2>
      {pending.length === 0 ? <p className="mb-10 text-sm text-muted-foreground">No refund requests right now.</p> : null}
      <div className="mb-10 flex flex-col gap-4">
        {pending.map((r) => {
          const age = daysBetween(r.chargedAt, r.createdAt);
          const inWindow = age <= REFUND_WINDOW_DAYS;
          const canceled = stripeCancel.get(r.id);
          const charges = chargesFor.get(r.user.id) ?? [];
          const charge = charges.find((c) => c.invoiceId === r.invoiceId);
          let check: { ok: boolean; text: string };
          let deny: string;
          if (r.reason === "after_cancel") {
            check = !canceled
              ? { ok: false, text: "Stripe has no cancellation on record for this plan." }
              : canceled < r.chargedAt
                ? { ok: true, text: `Stripe shows the plan was canceled on ${day(canceled)}, before this charge.` }
                : { ok: false, text: `Stripe shows the plan was canceled on ${day(canceled)}, after this charge.` };
            deny = "Stripe's records don't show a cancellation before this charge.";
          } else if (r.reason === "double_charge") {
            const dup = charge ? duplicateOf(charge, charges) : null;
            check = dup
              ? { ok: true, text: `Another charge on ${day(dup.chargedAt)} is within 25 days of this one.` }
              : { ok: false, text: "No other charge within 25 days of this one in Stripe." };
            deny = "Stripe's records show only one charge for this period.";
          } else if (r.reason === "yearly_renewal") {
            const ok = !!charge && renewalRefundable(charge, r.createdAt);
            check = ok
              ? { ok: true, text: `A yearly renewal, asked ${age} day${age === 1 ? "" : "s"} after the charge: inside the ${REFUND_WINDOW_DAYS}-day window.` }
              : { ok: false, text: !charge ? "Couldn't find this charge in Stripe." : !charge.yearly ? "This is a monthly charge, not a yearly renewal." : charge.first ? "This is the first yearly charge, not a renewal." : `Asked ${age} days after the charge: outside the ${REFUND_WINDOW_DAYS}-day window.` };
            deny = "This charge isn't a yearly renewal refunded within 7 days, so under the Refund Policy it's final. You keep Plus until the period ends.";
          } else if (r.reason === "changed_mind") {
            check = inWindow
              ? { ok: true, text: `Old policy: asked ${age} day${age === 1 ? "" : "s"} after the charge, inside the ${REFUND_WINDOW_DAYS}-day window.` }
              : { ok: false, text: `Old policy: asked ${age} days after the charge, outside the ${REFUND_WINDOW_DAYS}-day window.` };
            deny = "Under the Refund Policy, charges are final when you change your mind. You keep Plus until the period ends.";
          } else {
            check = { ok: false, text: "Needs your judgment: read their details. Ask a parent if a law is named." };
            deny = "Under the Refund Policy this charge is final. You keep Plus until the period ends.";
          }
          const suggestDeny = check.ok ? undefined : deny;
          return (
            <article key={r.id} className="rounded-2xl border bg-card p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-lg font-medium">{money(r.amount)}</p>
                <p className="text-sm text-muted-foreground">Requested {day(r.createdAt)}</p>
              </div>
              <p className="text-sm">
                {r.user.name || "No name"} · <span className="text-muted-foreground">{r.user.email}</span>
              </p>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-muted-foreground">Charged</dt>
                <dd>{day(r.chargedAt)}</dd>
                <dt className="text-muted-foreground">Reason</dt>
                <dd>{r.reason === "after_cancel" ? `Charged after canceling (says they canceled ${r.canceledOn ?? "?"})` : (REASON_LABEL[r.reason] ?? r.reason)}</dd>
                {r.details ? (
                  <>
                    <dt className="text-muted-foreground">Details</dt>
                    <dd className="whitespace-pre-wrap">{r.details}</dd>
                  </>
                ) : null}
              </dl>
              <p className={`mt-3 rounded-lg px-3 py-2 text-sm ${check.ok ? "bg-carbon-wash" : "border border-warn/20 bg-warn-wash text-warn"}`}>
                {check.ok ? "Meets the policy. " : "Doesn't meet the policy. "}
                {check.text}
              </p>
              <RefundReview id={r.id} suggestDeny={suggestDeny} />
            </article>
          );
        })}
      </div>

      {done.length > 0 ? (
        <>
          <h2 className="mb-3 text-xl">Decided</h2>
          <div className="overflow-x-auto rounded-2xl border bg-card">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="border-b text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Decision</th>
                  <th className="px-4 py-3 font-medium">Note</th>
                </tr>
              </thead>
              <tbody>
                {done.map((r) => (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="px-4 py-3">{r.user.email}</td>
                    <td className="num px-4 py-3">{money(r.amount)}</td>
                    <td className="px-4 py-3">
                      {r.status === "approved" ? "Refunded" : "Denied"}
                      {r.decidedAt ? ` ${day(r.decidedAt)}` : ""}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{r.adminNote ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </PageBody>
  );
}

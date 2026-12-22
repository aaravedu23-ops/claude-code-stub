import type { Metadata } from "next";
import Link from "next/link";
import { PageBody, PageHeader } from "@/components/stub/page-header";
import { RefundForm } from "@/components/stub/refund-form";
import { listCharges, REFUND_WINDOW_DAYS, renewalRefundable } from "@/lib/refunds";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Request a refund", robots: { index: false, follow: false } };

const label = (amount: number, d: Date) =>
  `$${(amount / 100).toFixed(2)} on ${d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`;

export default async function RefundRequestPage() {
  const user = await requireUser();
  const charges = await listCharges(user.id).catch(() => []);

  return (
    <PageBody className="max-w-2xl">
      <PageHeader
        title="Request a refund"
        description="Charges are final, except for billing mistakes and yearly renewals you didn't mean to keep. Your payment history comes straight from Stripe, so that's the proof."
      />
      {charges.length === 0 ? (
        <div className="rounded-2xl border bg-card p-5 text-sm">
          <p className="font-medium">No Stub Plus charges in the last 90 days.</p>
          <p className="mt-1 text-muted-foreground">
            Questions about an older charge? See the{" "}
            <Link href="/refunds" className="underline underline-offset-2">
              Refund Policy
            </Link>
            .
          </p>
        </div>
      ) : (
        <RefundForm
          windowDays={REFUND_WINDOW_DAYS}
          charges={charges.map((c) => ({
            invoiceId: c.invoiceId,
            label: label(c.amount, c.chargedAt),
            renewalOk: renewalRefundable(c),
            request: c.request,
          }))}
        />
      )}
      <p className="mt-8 text-sm text-muted-foreground">
        Read the full{" "}
        <Link href="/refunds" className="underline underline-offset-2">
          Refund Policy
        </Link>
        .
      </p>
    </PageBody>
  );
}

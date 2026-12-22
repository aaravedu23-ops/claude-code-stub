"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { requestRefund } from "@/lib/refund-actions";
import { cn } from "@/lib/utils";

export type ChargeOption = { invoiceId: string; label: string; renewalOk: boolean; request: "pending" | "approved" | "denied" | null };

type Reason = "after_cancel" | "double_charge" | "yearly_renewal" | "other";

const STATUS = { pending: "Refund requested, being reviewed", approved: "Refunded", denied: "Refund not approved" } as const;

/** Customer picks one of their own Stripe charges and why they want it back. */
export function RefundForm({ charges, windowDays }: { charges: ChargeOption[]; windowDays: number }) {
  const router = useRouter();
  const available = charges.filter((c) => !c.request || c.request === "denied");
  const [invoiceId, setInvoiceId] = useState(available[0]?.invoiceId ?? "");
  const [reason, setReason] = useState<Reason>("after_cancel");
  const [canceledOn, setCanceledOn] = useState("");
  const [details, setDetails] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();
  const picked = charges.find((c) => c.invoiceId === invoiceId);
  const renewalBlocked = reason === "yearly_renewal" && !!picked && !picked.renewalOk;
  const reasons: { value: Reason; title: string; hint: string }[] = [
    { value: "after_cancel", title: "I was charged after I canceled", hint: "Checked against Stripe's cancellation records." },
    { value: "double_charge", title: "I was charged twice for the same period", hint: "Checked against your payment history." },
    { value: "yearly_renewal", title: "My yearly plan renewed and I didn't mean to keep it", hint: `Within ${windowDays} days of a yearly renewal. Not for your first yearly charge or monthly plans.` },
    { value: "other", title: "Something else the law requires", hint: "Tell us which law or situation applies below." },
  ];

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await requestRefund({ invoiceId, reason, details, canceledOn });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSent(true);
      router.refresh();
    });
  }

  if (sent) {
    return (
      <div className="rounded-2xl border bg-card p-5">
        <p className="font-medium">Request sent.</p>
        <p className="mt-1 text-sm text-muted-foreground">You&apos;ll get an email with the decision, usually within a few days.</p>
        <Link href="/settings" className="mt-4 inline-block text-sm font-medium text-primary underline underline-offset-2">
          Back to Settings
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Which charge?</legend>
        {charges.map((c) => {
          const locked = !!c.request && c.request !== "denied";
          return (
            <label
              key={c.invoiceId}
              className={cn(
                "flex items-center gap-3 rounded-xl border bg-card px-4 py-3 text-sm",
                invoiceId === c.invoiceId && "border-primary",
                locked ? "opacity-60" : "cursor-pointer",
              )}
            >
              <input type="radio" name="charge" value={c.invoiceId} checked={invoiceId === c.invoiceId} onChange={() => setInvoiceId(c.invoiceId)} disabled={locked} />
              <span className="flex-1">{c.label}</span>
              {c.request ? <span className="text-xs text-muted-foreground">{STATUS[c.request]}</span> : null}
            </label>
          );
        })}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Why?</legend>
        {reasons.map((r) => (
          <label key={r.value} className={cn("flex cursor-pointer items-start gap-3 rounded-xl border bg-card px-4 py-3 text-sm", reason === r.value && "border-primary")}>
            <input type="radio" name="reason" className="mt-1" checked={reason === r.value} onChange={() => setReason(r.value)} />
            <span>
              {r.title}
              <span className="block text-muted-foreground">{r.hint}</span>
            </span>
          </label>
        ))}
        <p className="mt-1 text-xs text-muted-foreground">
          Changed your mind? Charges are final under the{" "}
          <Link href="/refunds" className="underline underline-offset-2">
            Refund Policy
          </Link>
          , but you can cancel any time in Settings and keep Plus until the period ends.
        </p>
      </fieldset>

      {renewalBlocked ? (
        <p className="rounded-xl border border-warn/20 bg-warn-wash px-4 py-3 text-sm text-warn">
          This charge isn&apos;t a yearly renewal from the last {windowDays} days, so it can&apos;t be refunded this way. See the{" "}
          <Link href="/refunds" className="underline">
            Refund Policy
          </Link>
          .
        </p>
      ) : null}

      {reason === "after_cancel" ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="canceled-on">When did you cancel?</Label>
          <Input id="canceled-on" type="date" className="w-48" value={canceledOn} onChange={(e) => setCanceledOn(e.target.value)} />
        </div>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="details">
          {reason === "other" ? "What happened?" : <>Anything else? <span className="font-normal text-muted-foreground">(optional)</span></>}
        </Label>
        <Textarea id="details" rows={3} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} />
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div>
        <Button type="submit" disabled={pending || !invoiceId || renewalBlocked}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Send refund request
        </Button>
      </div>
    </form>
  );
}

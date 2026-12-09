"use client";

import { Check, Loader2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { approveRefund, denyRefund } from "@/lib/refund-actions";

/** Approve (refunds through Stripe) or deny (with a reason the customer sees). */
export function RefundReview({ id, suggestDeny }: { id: string; suggestDeny?: string }) {
  const router = useRouter();
  const [note, setNote] = useState(suggestDeny ?? "");
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  function run(action: "approve" | "deny") {
    setError(null);
    startTransition(async () => {
      const res = action === "approve" ? await approveRefund(id, note) : await denyRefund(id, note);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="mt-4 flex flex-col gap-2 border-t pt-4">
      <Textarea
        rows={2}
        placeholder="Note to the customer (required to deny, optional to approve)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        aria-label="Note to the customer"
      />
      <div className="flex flex-wrap gap-2">
        {confirming ? (
          <>
            <Button onClick={() => run("approve")} disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : <Check />}
              Yes, refund in Stripe and cancel Plus
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(false)} disabled={pending}>
              Back
            </Button>
          </>
        ) : (
          <>
            <Button onClick={() => setConfirming(true)} disabled={pending}>
              <Check />
              Approve refund
            </Button>
            <Button variant="outline" className="bg-card" onClick={() => run("deny")} disabled={pending || !note.trim()}>
              {pending ? <Loader2 className="animate-spin" /> : <X />}
              Deny
            </Button>
          </>
        )}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

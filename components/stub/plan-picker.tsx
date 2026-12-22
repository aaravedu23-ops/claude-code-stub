"use client";

import { Check, Loader2, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FREE_FEATURES, PLUS_FEATURES } from "@/lib/plus-features";
import { cn } from "@/lib/utils";

type Interval = "month" | "year";

const TRIAL_DAYS = 7;

/** Free vs Stub Plus, with a monthly/yearly switch. Used after sign-up and on the upgrade page. */
export function PlanPicker({
  from,
  billingEnabled,
  trial = false,
}: {
  from: "welcome" | "upgrade";
  billingEnabled: boolean;
  /** First-time subscriber: checkout starts with a free week. */
  trial?: boolean;
}) {
  const router = useRouter();
  const [interval, setInterval] = useState<Interval>("year");
  const [autoRenew, setAutoRenew] = useState(true);
  const [pending, setPending] = useState<"plus" | "free" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function choosePlus() {
    setError(null);
    setPending("plus");
    const res = await fetch("/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ interval, from, autoRenew }),
    }).catch(() => null);
    const body = await res?.json().catch(() => null);
    if (res?.ok && body?.url) {
      window.location.href = body.url;
      return;
    }
    setPending(null);
    setError(body?.error ?? "Couldn't start checkout. Check your connection and try again.");
  }

  async function chooseFree() {
    setPending("free");
    await fetch("/api/billing/choose-free", { method: "POST" }).catch(() => null);
    router.push("/overview");
    router.refresh();
  }

  return (
    <div>
      <div role="radiogroup" aria-label="Billing period" className="mx-auto mb-6 flex w-fit rounded-full border bg-card p-1 text-sm">
        {(["year", "month"] as const).map((i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={interval === i}
            onClick={() => setInterval(i)}
            className={cn(
              "rounded-full px-4 py-1.5 font-medium transition-colors",
              interval === i ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {i === "month" ? "Monthly" : "Yearly"}
            {i === "year" ? (
              <span className={cn("ml-1.5 text-xs", interval === i ? "opacity-80" : "text-primary")}>{billingEnabled ? "First year $30" : "2 months free"}</span>
            ) : null}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="flex flex-col rounded-2xl border-2 border-primary bg-card p-6 md:order-2">
          <div className="flex items-center gap-2">
            <Sparkles className="size-5 text-primary" />
            <h2 className="text-2xl">Stub Plus</h2>
          </div>
          {billingEnabled && interval === "year" ? (
            <>
              <p className="mt-3">
                <span className="num text-4xl">$30</span>
                <span className="text-muted-foreground"> first year</span>
                <span className="num ml-2 text-muted-foreground line-through decoration-1">$40</span>
              </p>
              <p className="mt-1 text-sm text-muted-foreground">That&apos;s $2.50 a month. Then $40 a year. Cancel any time.</p>
            </>
          ) : (
            <>
              <p className="mt-3">
                <span className="num text-4xl">{interval === "month" ? "$4" : "$40"}</span>
                <span className="text-muted-foreground"> / {interval}</span>
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {interval === "year" ? "That's $3.33 a month. Cancel any time." : "Cancel any time."}
              </p>
            </>
          )}
          {billingEnabled && trial ? (
            <p className="mt-3 w-fit rounded-full bg-carbon-wash px-2.5 py-1 text-xs font-medium text-primary">Free for the first {TRIAL_DAYS} days</p>
          ) : null}
          <p className="mt-5 text-sm font-medium">Everything in Free, plus:</p>
          <ul className="mt-3 flex flex-col gap-3">
            {PLUS_FEATURES.map((f) => (
              <li key={f.title} className="flex gap-2.5 text-sm">
                <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>
                  <span className="font-medium">{f.title}.</span> <span className="text-muted-foreground">{f.body}</span>
                </span>
              </li>
            ))}
          </ul>
          <Button size="lg" className="mt-6 w-full" onClick={choosePlus} disabled={pending !== null || !billingEnabled}>
            {pending === "plus" ? <Loader2 className="animate-spin" /> : null}
            {!billingEnabled
              ? "Plus is coming soon"
              : trial
                ? `Start my ${TRIAL_DAYS}-day free trial`
                : `Get Plus for ${interval === "month" ? "$4/month" : "$30 the first year"}`}
          </Button>
          {billingEnabled ? (
            <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border bg-background/60 px-3.5 py-3 text-sm">
              <input type="checkbox" className="mt-0.5 size-4 accent-primary" checked={autoRenew} onChange={(e) => setAutoRenew(e.target.checked)} />
              <span>
                <span className="font-medium">Renew automatically</span>
                <span className="block text-muted-foreground">
                  {autoRenew
                    ? `Keeps Plus going each ${interval}. Turn it off any time in Settings.`
                    : trial
                      ? "Off: Plus ends when the free trial ends. You won't be charged."
                      : `Off: Plus ends after one ${interval}. You won't be charged again.`}
                </span>
              </span>
            </label>
          ) : null}
          {billingEnabled && trial && autoRenew ? (
            <p className="mt-3 text-center text-sm text-muted-foreground" suppressHydrationWarning>
              Free until {trialEnd()}, then {interval === "month" ? "$4 a month" : "$30 for your first year"}. Cancel before then and you pay nothing.
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <p className="mt-3 text-center text-xs text-muted-foreground">
            Secure checkout by Stripe. Stub never sees your card number. {autoRenew ? "Renews until you cancel." : "Won't renew."} See the{" "}
            <Link href="/terms" className="underline underline-offset-2">Terms</Link> and{" "}
            <Link href="/refunds" className="underline underline-offset-2">Refund Policy</Link>.
          </p>
        </section>

        <section className="flex flex-col rounded-2xl border bg-card p-6 md:order-1">
          <h2 className="text-2xl">Free</h2>
          <p className="mt-3">
            <span className="num text-4xl">$0</span>
            <span className="text-muted-foreground"> forever</span>
          </p>
          <ul className="mt-5 flex flex-col gap-3">
            {FREE_FEATURES.map((f) => (
              <li key={f} className="flex gap-2.5 text-sm">
                <Check className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                {f}
              </li>
            ))}
          </ul>
          {from === "welcome" ? (
            <Button variant="outline" size="lg" className="mt-auto w-full bg-card max-md:mt-6" onClick={chooseFree} disabled={pending !== null}>
              {pending === "free" ? <Loader2 className="animate-spin" /> : null}
              Start free
            </Button>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function trialEnd() {
  return new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000).toLocaleDateString("en-US", { month: "long", day: "numeric" });
}

/** Opens Stripe's page for changing plan, updating the card or canceling. */
export function ManageBillingButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function open() {
    setPending(true);
    setError(null);
    const res = await fetch("/api/billing/portal", { method: "POST" }).catch(() => null);
    const body = await res?.json().catch(() => null);
    if (res?.ok && body?.url) {
      window.location.href = body.url;
      return;
    }
    setPending(false);
    setError(body?.error ?? "Couldn't open billing. Try again.");
  }
  return (
    <div>
      <Button variant="outline" className="bg-card" onClick={open} disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : null}
        Manage billing
      </Button>
      {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
    </div>
  );
}

/** Founders skip payment: this just finishes the welcome step. */
export function ContinueButton({ label }: { label: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  async function go() {
    setPending(true);
    await fetch("/api/billing/choose-free", { method: "POST" }).catch(() => null);
    router.push("/overview");
    router.refresh();
  }
  return (
    <Button size="lg" className="w-full" onClick={go} disabled={pending}>
      {pending ? <Loader2 className="animate-spin" /> : null}
      {label}
    </Button>
  );
}

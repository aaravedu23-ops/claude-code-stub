import { Check, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { cookies } from "next/headers";
import { ClaimInvite } from "@/components/stub/invite";
import { ContinueButton, PlanPicker } from "@/components/stub/plan-picker";
import { INVITE_COOKIE } from "@/lib/invites";
import { getPlan } from "@/lib/plan";
import { PLUS_FEATURES } from "@/lib/plus-features";
import { requireUser } from "@/lib/session";
import { billingEnabled } from "@/lib/stripe";

export const metadata: Metadata = { title: "Choose your plan", robots: { index: false, follow: false } };

/** The step right after sign-up: founders get Plus free, everyone else picks Free or Plus. */
export default async function WelcomePage() {
  const user = await requireUser();
  const plan = await getPlan(user.id);
  if (plan.planChosen && !plan.founder) redirect("/overview");

  return (
    <div className="paper-grain flex min-h-full flex-1 flex-col">
      <header className="mx-auto flex h-16 w-full max-w-4xl items-center px-5">
        <Logo />
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-5 pt-[4vh] pb-16">
        {plan.founder ? (
          <div className="mx-auto max-w-md">
            <p className="flex items-center gap-2 text-sm font-medium text-primary">
              <Sparkles className="size-4" /> Founding member
            </p>
            <h1 className="mt-2 text-4xl">You get Stub Plus free.</h1>
            <p className="mt-3 text-muted-foreground">
              Only Stub&apos;s first 50 accounts get this, and you&apos;re one of them. As a thank-you, every Plus feature is yours for as long as Stub runs. No card needed.
            </p>
            <ul className="mt-6 flex flex-col gap-3 rounded-2xl border bg-card p-5">
              {PLUS_FEATURES.map((f) => (
                <li key={f.title} className="flex gap-2.5 text-sm">
                  <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span>
                    <span className="font-medium">{f.title}.</span> <span className="text-muted-foreground">{f.body}</span>
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-6">
              <ContinueButton label="Start using Stub" />
            </div>
          </div>
        ) : (
          <>
            <h1 className="text-center text-4xl">Pick your plan</h1>
            <p className="mx-auto mt-3 mb-8 max-w-md text-center text-muted-foreground">
              Start free, or get the AI features with Stub Plus. You can switch any time in Settings.
            </p>
            {plan.bonusUntil ? (
              <p className="mx-auto mb-6 max-w-md rounded-xl border border-primary/20 bg-carbon-wash px-4 py-3 text-center text-sm">
                Your friend&apos;s invite gave you a month of Stub Plus free, until{" "}
                {plan.bonusUntil.toLocaleDateString("en-US", { month: "long", day: "numeric" })}. Pick Free below to just use it.
              </p>
            ) : null}
            <PlanPicker from="welcome" billingEnabled={billingEnabled} trial={plan.trialEligible} />
          </>
        )}
      </main>
      {(await cookies()).has(INVITE_COOKIE) ? <ClaimInvite /> : null}
    </div>
  );
}

import type { Metadata } from "next";
import { Contact, UPDATED } from "../legal";

export const metadata: Metadata = { title: "Refund Policy" };

export default function RefundsPage() {
  return (
    <>
      <h1>Refund Policy</h1>
      <p className="text-sm text-muted-foreground">Last updated {UPDATED}</p>

      <h2>Canceling</h2>
      <p>
        Cancel Stub Plus any time in Settings → Manage billing. You won&apos;t be charged again, and you keep Plus until the end of the
        month or year you already paid for.
      </p>

      <h2>Try it free first</h2>
      <p>
        Your first Stub Plus subscription starts with a 7-day free trial. Cancel during the trial and you pay nothing. We&apos;ll email
        you before the trial ends.
      </p>

      <h2>Refunds</h2>
      <p>
        All charges are final. We don&apos;t give refunds if you change your mind, pick the wrong plan, or stop using Stub. We give a
        full refund only in these cases:
      </p>
      <ul>
        <li>
          <strong>Charged after you canceled.</strong> That&apos;s our mistake.
        </li>
        <li>
          <strong>Charged twice for the same period.</strong>
        </li>
        <li>
          <strong>Yearly renewals.</strong> If your yearly plan renews and you didn&apos;t mean to keep it, ask within 7 days of the
          renewal charge. This doesn&apos;t cover your first yearly charge or monthly plans.
        </li>
        <li>
          <strong>When the law requires it.</strong>
        </li>
      </ul>
      <p>A refund is for the amount you actually paid, including any discount. A refund also ends your Stub Plus plan.</p>

      <h2>How to ask</h2>
      <p>
        Sign in and go to Settings → Request a refund. Pick the charge from your payment history and choose the reason that applies. You&apos;ll get an
        email when it&apos;s reviewed, usually within a few days.
      </p>

      <h2>Proof needed</h2>
      <p>Every refund request needs proof, or it can&apos;t be processed:</p>
      <ul>
        <li>The request must come from your signed-in Stub account.</li>
        <li>The charge must be picked from your own payment history, which comes straight from Stripe&apos;s records.</li>
        <li>For a charge after canceling, Stripe&apos;s records must show you canceled before the charge.</li>
      </ul>
      <p>
        Can&apos;t sign in? Email <Contact /> from the address on your Stub account with the charge&apos;s date, amount and the last four
        digits of the card. Approved refunds go back to the card you paid with and usually show up within 5 to 10 business days.
      </p>
    </>
  );
}

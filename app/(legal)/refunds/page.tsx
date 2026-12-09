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

      <h2>Refunds</h2>
      <ul>
        <li>Changed your mind? Ask within 7 days of a charge for a full refund of that charge.</li>
        <li>After 7 days, charges aren&apos;t refunded, including charges you made by mistake (for example, picking the wrong plan). You keep Plus until the period ends.</li>
        <li>Charged after you canceled? That&apos;s an error on Stub&apos;s side, and you&apos;ll get a full refund once it&apos;s confirmed.</li>
      </ul>

      <h2>How to ask</h2>
      <p>
        Sign in and go to Settings → Request a refund. Pick the charge from your payment history and choose the reason. You&apos;ll get an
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
        digits of the card. Approved refunds go back to the card you paid with and usually show up within 5 to 10 business days. A refund
        also ends your Stub Plus plan.
      </p>
    </>
  );
}

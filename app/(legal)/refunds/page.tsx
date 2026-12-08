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

      <h2>Proof needed</h2>
      <p>Every refund request needs proof, or it can&apos;t be processed:</p>
      <ul>
        <li>The request must come from the email address on your Stub account.</li>
        <li>Include the Stripe receipt for the charge (it was emailed to you when you paid), or its date, amount and the last four digits of the card.</li>
        <li>For a charge after canceling, include the cancellation confirmation from Stripe, or the date you canceled.</li>
      </ul>
      <p>Each request is checked against Stripe&apos;s payment records before a refund is given.</p>

      <h2>How to ask</h2>
      <p>
        Email <Contact /> from the address on your Stub account. Refunds go back to the card you paid with and usually show up within 5
        to 10 business days.
      </p>
    </>
  );
}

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
        <li>Charged by mistake, or charged after you canceled? You&apos;ll get a full refund.</li>
        <li>After 7 days, charges aren&apos;t refunded for the part of the period that&apos;s left, but you keep Plus until it ends.</li>
      </ul>

      <h2>How to ask</h2>
      <p>
        Email <Contact /> from the address on your Stub account. Refunds go back to the card you paid with and usually show up within 5
        to 10 business days.
      </p>
    </>
  );
}

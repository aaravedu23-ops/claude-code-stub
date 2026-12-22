import type { Metadata } from "next";
import Link from "next/link";
import { Contact, UPDATED } from "../legal";

export const metadata: Metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return (
    <>
      <h1>Terms of Service</h1>
      <p className="text-sm text-muted-foreground">Last updated {UPDATED}</p>
      <p>
        These terms cover your use of Stub, the expense tracker at olympasone.com. By creating an account you agree to them. If you
        don&apos;t agree, please don&apos;t use Stub.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>You must be at least 13 years old to use Stub.</li>
        <li>Keep your password private. You&apos;re responsible for what happens in your account.</li>
        <li>Give a real email address so you can reset your password and get account emails.</li>
      </ul>

      <h2>What Stub is (and isn&apos;t)</h2>
      <p>
        Stub helps you record and understand your spending. It is not a bank, does not move money, and does not give financial, tax or
        legal advice. Stub can read receipts and statements automatically, but it can make mistakes, so check important numbers yourself.
      </p>

      <h2>Stub Plus</h2>
      <ul>
        <li>Stub Plus is an optional subscription: $4 a month or $40 a year, plus any tax that applies. While the launch offer runs, your first year on the yearly plan is $30; it renews at $40.</li>
        <li>Your first Stub Plus subscription starts with a 7-day free trial. You add a card, and you&apos;re charged when the trial ends unless you cancel before then. One free trial per person.</li>
        <li>Payments are handled by Stripe. Stub never sees or stores your full card number.</li>
        <li>Your subscription renews automatically until you cancel, unless you turn off &ldquo;Renew automatically&rdquo; at checkout. Cancel any time in Settings → Manage billing. We email you before a trial ends, before a plan renews, and before a plan that won&apos;t renew ends.</li>
        <li>When you cancel, you keep Plus until the end of the period you paid for. Refunds are covered by the <Link href="/refunds">Refund Policy</Link>.</li>
        <li>Founding members (the first 50 accounts ever made on Stub) get Plus free for as long as Stub runs. Accounts made after the first 50 don&apos;t qualify, even if earlier accounts are deleted.</li>
        <li>Invites: when someone makes a new account with your invite link, they get 7 days of Plus free. You get 30 days of Plus free too, or a $4 credit on your bill if you already pay, for up to 12 friends. Rewards have no cash value, and rewards from fake or duplicate accounts can be removed.</li>
        <li>If prices change, existing subscribers are told by email at least 30 days before the change applies to them.</li>
      </ul>

      <h2>Your data</h2>
      <p>
        What you put in Stub stays yours. The <Link href="/privacy">Privacy Policy</Link> explains what Stub stores and why. You can delete
        your account and everything in it from Settings at any time.
      </p>

      <h2>Fair use</h2>
      <p>
        Don&apos;t use Stub to break the law, attack or overload the service, or access other people&apos;s accounts. Stub may suspend
        accounts that do.
      </p>

      <h2>Changes and availability</h2>
      <p>
        Stub is a small, independent project and is provided &quot;as is&quot;. Features may change, and the service may occasionally be
        unavailable. Stub isn&apos;t liable for losses from using it, to the extent the law allows. If these terms change in an important
        way, account holders will be told by email.
      </p>

      <h2>Contact</h2>
      <p>
        Questions? Reach Stub at <Contact />.
      </p>
    </>
  );
}

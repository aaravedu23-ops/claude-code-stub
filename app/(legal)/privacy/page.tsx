import type { Metadata } from "next";
import { Contact, UPDATED } from "../legal";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <>
      <h1>Privacy Policy</h1>
      <p className="text-sm text-muted-foreground">Last updated {UPDATED}</p>
      <p>Stub keeps only what it needs to track your spending, and never sells your data or shows ads.</p>

      <h2>What Stub stores</h2>
      <ul>
        <li>Your account: name, email, and a scrambled (hashed) password, or your Google sign-in if you use it.</li>
        <li>What you add: expenses, stores, amounts, dates, notes, categories, budgets, and receipt photos (shrunk to save space).</li>
        <li>Cards: a nickname, the issuer, the network and the last four digits only. Never the full card number.</li>
        <li>Sign-in sessions, including the device&apos;s IP address and browser, to keep you signed in and your account secure.</li>
        <li>If you subscribe to Stub Plus: your plan, its renewal date, and a Stripe customer ID.</li>
      </ul>

      <h2>Services Stub uses</h2>
      <ul>
        <li>Vercel hosts the site and counts visits without cookies (Web Analytics and Speed Insights).</li>
        <li>Stripe processes Stub Plus payments. Your card details go straight to Stripe, under Stripe&apos;s privacy policy.</li>
        <li>Anthropic (Claude) reads receipts and statements for Stub Plus AI features, and answers help chat questions. Only the file or question is sent, and it&apos;s used to give you the answer.</li>
        <li>Resend sends Stub&apos;s emails, such as password reset codes and your monthly report.</li>
      </ul>

      <h2>Emails</h2>
      <p>Stub emails you for password resets, a monthly spending report (turn it off in Settings), and important account or billing changes.</p>

      <h2>Deleting your data</h2>
      <p>Delete your account in Settings and everything in it is erased. Payment records Stripe must keep by law stay with Stripe.</p>

      <h2>Children</h2>
      <p>Stub is for people 13 and older. If you believe a child under 13 has made an account, contact Stub and it will be deleted.</p>

      <h2>Contact</h2>
      <p>
        Questions about your data? Reach Stub at <Contact />.
      </p>
    </>
  );
}

import "server-only";
import { ADMINS } from "@/lib/admin";
import { appUrl } from "@/lib/app-url";
import { prisma } from "@/lib/db";
import { emailShell, sendEmail } from "@/lib/email";

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const day = (d: Date) => d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" });
const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const button = (href: string, label: string) =>
  `<p style="margin:20px 0 0"><a href="${href}" style="display:inline-block;background:#2f45c9;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600">${label}</a></p>`;

type Mail = { subject: string; lines: string[]; cta?: { href: string; label: string } };

/** Sends one billing email. Failures are logged, never thrown, so a webhook or refund never fails over an email. */
async function send(to: string, mail: Mail) {
  try {
    const html = emailShell(
      mail.lines.map((l) => `<p style="margin:0 0 12px">${l}</p>`).join("") + (mail.cta ? button(mail.cta.href, mail.cta.label) : ""),
    );
    const text = mail.lines.map((l) => l.replace(/<[^>]+>/g, "")).join("\n\n") + (mail.cta ? `\n\n${mail.cta.label}: ${mail.cta.href}` : "");
    await sendEmail({ to, subject: mail.subject, html, text });
  } catch (err) {
    console.error(`Billing email "${mail.subject}" failed`, err);
  }
}

async function customer(customerId: string) {
  return prisma.user.findUnique({ where: { stripeCustomerId: customerId }, select: { email: true, name: true, planPeriodEnd: true, planInterval: true } });
}

const settings = () => `${appUrl()}/settings`;
const plan = (interval: string | null | undefined) => (interval === "year" ? "yearly" : "monthly");

export async function emailPaymentReceived(customerId: string, o: { amount: number; first: boolean; interval?: string | null; periodEnd?: Date | null; invoiceUrl?: string | null }) {
  const u = await customer(customerId);
  if (!u) return;
  await send(u.email, {
    subject: o.first ? "Welcome to Stub Plus: payment received" : "Your Stub Plus renewal: payment received",
    lines: [
      o.first ? "Thanks for getting Stub Plus! Every Plus feature is now unlocked." : "Your Stub Plus subscription renewed.",
      `We charged <strong>${money(o.amount)}</strong> for your ${plan(o.interval ?? u.planInterval)} plan.${o.periodEnd ? ` It's paid through ${day(o.periodEnd)}.` : ""}`,
      ...(o.invoiceUrl ? [`<a href="${o.invoiceUrl}">View or download your receipt</a>`] : []),
      "You can change plans or cancel any time in Settings.",
    ],
    cta: { href: settings(), label: "Open Settings" },
  });
}

export async function emailPaymentFailed(customerId: string, o: { amount: number; nextTry?: Date | null }) {
  const u = await customer(customerId);
  if (!u) return;
  await send(u.email, {
    subject: "Action needed: your Stub Plus payment didn't go through",
    lines: [
      `We couldn't charge <strong>${money(o.amount)}</strong> for Stub Plus. This usually means the card expired or was declined.`,
      o.nextTry ? `We'll try again on ${day(o.nextTry)}. Update your card before then to keep Plus.` : "Update your card to keep Plus.",
      "Open Settings, then Manage billing, to update your payment method.",
    ],
    cta: { href: settings(), label: "Update my card" },
  });
}

/** Sent by the daily renewals job: 3 days before a monthly plan renews, 30 days before a yearly one. */
export async function emailRenewalReminder(to: string, o: { amount: number; on: Date; interval: string }) {
  const yearly = o.interval === "year";
  await send(to, {
    subject: `Your Stub Plus ${plan(o.interval)} plan renews on ${day(o.on)}`,
    lines: [
      `Heads up: your Stub Plus ${plan(o.interval)} plan renews on <strong>${day(o.on)}</strong> for <strong>${money(o.amount)}</strong>, charged to the card on file.`,
      `Nothing to do if you want to keep it. To cancel${yearly ? " or switch to monthly" : " or switch to yearly (2 months free)"}, open Settings, then Manage billing, before that date.`,
    ],
    cta: { href: settings(), label: "Manage my plan" },
  });
}

/** Stripe's heads-up a few days before a free trial turns into a paid plan. */
export async function emailTrialEnding(customerId: string, o: { on: Date; amount: number; interval: string | null | undefined; firstYear: boolean }) {
  const u = await customer(customerId);
  if (!u) return;
  await send(u.email, {
    subject: `Your Stub Plus free trial ends on ${day(o.on)}`,
    lines: [
      `Your free trial of Stub Plus ends on <strong>${day(o.on)}</strong>.`,
      `Then we'll charge <strong>${money(o.amount)}</strong> to the card you added${o.firstYear ? " for your first year" : ` for your ${plan(o.interval)} plan`}, and Plus keeps going.`,
      "Don't want it? Cancel in Settings, then Manage billing, before that date and you won't pay anything. Your expenses stay either way.",
    ],
    cta: { href: settings(), label: "Manage my plan" },
  });
}

/** Sent by the daily job a few days before a plan that won't renew (or a trial with renewal off) ends. */
export async function emailPlanEnding(to: string, o: { on: Date; trial: boolean }) {
  await send(to, {
    subject: `Your Stub Plus ${o.trial ? "trial" : "plan"} ends on ${day(o.on)}`,
    lines: [
      `Your Stub Plus ${o.trial ? "free trial" : "plan"} ends on <strong>${day(o.on)}</strong>. It won't renew, so you won't be charged.`,
      "After that your account switches to Free. All your expenses, cards and categories stay.",
      "Want to keep Plus? Open Settings, then Manage billing, and turn renewal back on before that date.",
    ],
    cta: { href: settings(), label: "Keep Stub Plus" },
  });
}

export async function emailCancellationConfirmed(customerId: string, o: { until: Date | null }) {
  const u = await customer(customerId);
  if (!u) return;
  await send(u.email, {
    subject: "Your Stub Plus cancellation is confirmed",
    lines: [
      "You canceled Stub Plus. You won't be charged again.",
      o.until ? `You keep every Plus feature until <strong>${day(o.until)}</strong>. After that your account switches to Free and all your data stays.` : "Your account will switch to Free at the end of the period you paid for, and all your data stays.",
      "Changed your mind? You can turn renewal back on in Settings, then Manage billing.",
    ],
    cta: { href: settings(), label: "Open Settings" },
  });
}

export async function emailRenewalResumed(customerId: string, o: { on: Date | null }) {
  const u = await customer(customerId);
  if (!u) return;
  await send(u.email, {
    subject: "Stub Plus will keep renewing",
    lines: [`You turned renewal back on. Stub Plus continues${o.on ? ` and renews on ${day(o.on)}` : ""}.`],
    cta: { href: settings(), label: "Open Settings" },
  });
}

export async function emailPlanEnded(customerId: string) {
  const u = await customer(customerId);
  if (!u) return;
  await send(u.email, {
    subject: "Your Stub Plus plan has ended",
    lines: [
      "Your Stub Plus plan has ended and your account is now on Free. All your expenses, cards and categories are still there.",
      "You can come back to Plus any time from Settings.",
    ],
    cta: { href: `${appUrl()}/plus`, label: "See Stub Plus" },
  });
}

// ---------- Refunds ----------

export async function emailRefundReceived(to: string, o: { amount: number }) {
  await send(to, {
    subject: "We got your Stub Plus refund request",
    lines: [`We received your request to refund <strong>${money(o.amount)}</strong>. It'll be reviewed within a few days, and you'll get an email with the decision.`],
  });
}

export async function emailRefundToOwner(o: { email: string; amount: number; reason: string }) {
  for (const to of ADMINS) {
    await send(to, {
      subject: `New refund request: ${money(o.amount)}`,
      lines: [`${escape(o.email)} asked for a refund of <strong>${money(o.amount)}</strong> (${({ after_cancel: "charged after canceling", double_charge: "charged twice", yearly_renewal: "yearly renewal", other: "other" } as Record<string, string>)[o.reason] ?? o.reason}).`],
      cta: { href: `${appUrl()}/admin/refunds`, label: "Review it" },
    });
  }
}

export async function emailRefundApproved(to: string, o: { amount: number; note?: string | null }) {
  await send(to, {
    subject: "Your Stub Plus refund is approved",
    lines: [
      `Your refund of <strong>${money(o.amount)}</strong> is approved. It goes back to the card you paid with and usually shows up within 5 to 10 business days.`,
      ...(o.note ? [escape(o.note)] : []),
      "Your Stub Plus plan has been canceled, and your account is on Free. All your data stays.",
    ],
  });
}

export async function emailRefundDenied(to: string, o: { amount: number; note: string }) {
  await send(to, {
    subject: "About your Stub Plus refund request",
    lines: [
      `Your request to refund <strong>${money(o.amount)}</strong> wasn't approved.`,
      escape(o.note),
      `You can read the full policy at <a href="${appUrl()}/refunds">${appUrl().replace(/^https?:\/\//, "")}/refunds</a>.`,
    ],
  });
}

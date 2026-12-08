import "server-only";
import { ADMINS } from "@/lib/admin";
import { prisma } from "@/lib/db";
import { appUrl } from "@/lib/app-url";
import { emailShell, sendEmail } from "@/lib/email";

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Emails the site owners (ADMIN_EMAILS) when someone new signs up. Never blocks or breaks the sign-up. */
export async function sendSignupAlert(user: { name?: string | null; email: string }) {
  if (ADMINS.length === 0) return;
  try {
    const total = await prisma.user.count();
    const name = user.name?.trim() || "No name";
    const link = `${appUrl()}/admin`;
    await Promise.all(
      ADMINS.map((to) =>
        sendEmail({
          to,
          subject: `New Stub sign-up: ${name} (user #${total})`,
          text: `${name} (${user.email}) just signed up for Stub.\n\nYou now have ${total} users. Goal: 50.\n\nSee everyone: ${link}`,
          html: emailShell(
            `<p style="margin:0 0 12px"><strong>${escape(name)}</strong> (${escape(user.email)}) just signed up for Stub.</p>
<p style="margin:0 0 20px">You now have <strong>${total}</strong> users. Goal: 50.</p>
<p style="margin:0"><a href="${link}" style="color:#172033">See all users</a></p>`,
          ),
        }),
      ),
    );
  } catch (err) {
    console.error("Sign-up alert failed", err);
  }
}

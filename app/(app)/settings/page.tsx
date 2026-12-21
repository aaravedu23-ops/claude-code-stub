import { Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageBody, PageHeader } from "@/components/stub/page-header";
import { buttonVariants } from "@/components/ui/button";
import { isAdmin } from "@/lib/admin";
import { SettingsForm } from "@/components/stub/settings-form";
import { prisma } from "@/lib/db";
import { emailEnabled } from "@/lib/email";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const [settings, accounts] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, select: { name: true, monthlyEmails: true } }),
    prisma.account.findMany({ where: { userId: user.id }, select: { providerId: true } }),
  ]);

  return (
    <PageBody>
      <div className="max-w-2xl">
      <PageHeader
        title="Settings"
        actions={
          isAdmin(user.email) ? (
            <Link href="/admin" className={buttonVariants({ variant: "outline", className: "bg-card" })}>
              <Users />
              See all users
            </Link>
          ) : null
        }
      />
      <SettingsForm
        name={settings?.name ?? ""}
        email={user.email}
        monthlyEmails={settings?.monthlyEmails ?? true}
        signInMethods={accounts.map((a) => (a.providerId === "google" ? "Google" : "Email and password"))}
        emailConfigured={emailEnabled}
      />
      </div>
    </PageBody>
  );
}

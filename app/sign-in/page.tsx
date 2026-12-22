import type { Metadata } from "next";
import { Gift } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { googleEnabled, MIN_PASSWORD_LENGTH } from "@/lib/auth";
import { emailEnabled } from "@/lib/email";
import { INVITE_COOKIE } from "@/lib/invites";
import { getSession } from "@/lib/session";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  if (await getSession()) redirect("/overview");
  const { mode } = await searchParams;
  const invited = mode === "signup" && (await cookies()).has(INVITE_COOKIE);

  return (
    <div className="paper-grain flex min-h-full flex-1 flex-col">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center px-5">
        <Link href="/" className="rounded-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
          <Logo />
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-5 pt-[8vh] pb-16">
        <div className="w-full max-w-sm">
          {invited ? (
            <p className="mb-6 flex items-start gap-2 rounded-xl border border-primary/20 bg-carbon-wash px-4 py-3 text-sm">
              <Gift className="mt-0.5 size-4 shrink-0 text-primary" />A friend invited you. Make your account and you both get a month of Stub Plus free.
            </p>
          ) : null}
          <SignInForm
            initialMode={mode === "signup" ? "sign-up" : "sign-in"}
            googleEnabled={googleEnabled}
            emailConfigured={emailEnabled}
            minPasswordLength={MIN_PASSWORD_LENGTH}
          />
        </div>
      </main>
    </div>
  );
}

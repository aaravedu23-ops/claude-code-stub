import Link from "next/link";
import { Logo } from "@/components/logo";

/** Plain reading layout for the Terms, Privacy and Refund pages. */
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="paper-grain flex min-h-full flex-1 flex-col">
      <header className="mx-auto flex h-16 w-full max-w-3xl items-center px-5">
        <Link href="/" className="rounded-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
          <Logo />
        </Link>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pt-6 pb-16">
        <article className="legal flex flex-col gap-4 leading-relaxed [&_h1]:text-4xl [&_h2]:mt-6 [&_h2]:text-2xl [&_li]:ml-5 [&_li]:list-disc [&_a]:underline [&_a]:underline-offset-2">
          {children}
        </article>
        <nav className="mt-12 flex gap-4 border-t pt-6 text-sm text-muted-foreground">
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/refunds">Refunds</Link>
        </nav>
      </main>
    </div>
  );
}

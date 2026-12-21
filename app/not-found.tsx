import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

/** A receipt for the page that wasn't there. */
export default function NotFound() {
  return (
    <main className="paper-grain flex min-h-dvh flex-col items-center justify-center px-5 py-16">
      <Link href="/" aria-label="Stub home" className="mb-10 rounded-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
        <Logo />
      </Link>

      <div className="w-full max-w-[19rem] -rotate-2 drop-shadow-[0_18px_30px_rgb(20_28_60_/_0.14)]">
        <div
          className="receipt-edge bg-card px-6 pt-6 text-[0.8rem] leading-[1.75] text-foreground/80"
          style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}
        >
          <p className="text-center font-semibold tracking-[0.2em] text-foreground">STUB</p>
          <p className="text-center text-muted-foreground">Lost and found</p>
          <div className="my-3 border-t border-dashed border-foreground/25" />
          <p className="flex justify-between gap-4">
            <span>This page</span>
            <span>1</span>
          </p>
          <p className="flex justify-between gap-4 text-muted-foreground">
            <span>Found</span>
            <span>0</span>
          </p>
          <div className="mt-3 flex justify-between gap-4 border-t border-dashed border-foreground/25 pt-2 font-semibold text-foreground">
            <span>ERROR</span>
            <span>404</span>
          </div>
          <p className="mt-4 text-center text-muted-foreground">No charge. Thanks for visiting.</p>
        </div>
      </div>

      <h1 className="mt-12 text-center text-4xl md:text-5xl">This page isn&apos;t here.</h1>
      <p className="mt-3 max-w-sm text-center text-muted-foreground">
        The link may be old or mistyped. Your expenses are safe.
      </p>
      <Link href="/overview" className={buttonVariants({ size: "lg", className: "mt-8" })}>
        Go to your overview
      </Link>
    </main>
  );
}

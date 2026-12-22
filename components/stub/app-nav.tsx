"use client";

import { BarChart3, Camera, CreditCard, FileUp, LayoutGrid, LifeBuoy, LogOut, Plus, ReceiptText, Settings, Shapes, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/logo";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { useExpenseSheet } from "./expense-sheet";
import { toggleHelp } from "./help-chat";
import { MONTH_PAGES, rememberedMonth } from "./remember-month";

const items = [
  { href: "/overview", label: "Overview", icon: LayoutGrid },
  { href: "/expenses", label: "Expenses", icon: ReceiptText },
  { href: "/cards", label: "Cards", icon: CreditCard },
  { href: "/categories", label: "Categories", icon: Shapes },
  { href: "/insights", label: "Insights", icon: BarChart3 },
  { href: "/import", label: "Import", icon: FileUp },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppNav({
  user,
  helpEnabled = false,
  plus = false,
  billing = false,
  trial = false,
}: {
  user: { name: string; email: string; image: string | null };
  helpEnabled?: boolean;
  /** On Stub Plus (paid or founding member). Free accounts see a small Get Plus card. */
  plus?: boolean;
  /** Plus can be bought right now. Until then the card says it's coming soon. */
  billing?: boolean;
  /** Never subscribed, so Plus starts with a free week. */
  trial?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { open } = useExpenseSheet();
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  // The mobile + button opens a small menu: add by hand, scan a receipt, or import a statement.
  const [addOpen, setAddOpen] = useState(false);
  const choose = (action: () => void) => {
    setAddOpen(false);
    action();
  };
  useEffect(() => {
    if (!addOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setAddOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [addOpen]);

  // Overview, Expenses and Insights open on the month last viewed in this tab.
  const monthLink = (href: string) =>
    MONTH_PAGES.includes(href)
      ? (e: React.MouseEvent<HTMLAnchorElement>) => {
          const month = rememberedMonth();
          if (!month || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          router.push(`${href}?month=${month}`);
        }
      : undefined;

  async function signOut() {
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-card px-4 py-5 md:flex">
        <Link href="/overview" className="mb-8 rounded-md px-2 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
          <Logo />
        </Link>
        <nav aria-label="Main" className="flex flex-col gap-0.5">
          {items.map((it) => (
            <Link
              key={it.href}
              href={it.href}
              onClick={monthLink(it.href)}
              aria-current={isActive(it.href) ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-[background-color,color] duration-150 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:bg-muted",
                isActive(it.href) ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <it.icon className="size-4" />
              {it.label}
            </Link>
          ))}
          {helpEnabled ? (
            <button
              type="button"
              onClick={toggleHelp}
              aria-controls="help-chat"
              className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-muted-foreground transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:bg-muted"
            >
              <LifeBuoy className="size-4" />
              Help
            </button>
          ) : null}
        </nav>
        {plus ? null : (
          <Link
            href="/plus"
            className="group mt-auto mb-4 block rounded-xl border bg-carbon-wash/40 p-3.5 transition-[background-color,border-color] duration-150 hover:border-primary/30 hover:bg-carbon-wash/70 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <p className="flex items-center gap-1.5 text-sm font-medium">
              <Sparkles className="size-3.5 text-primary" />
              {billing && trial ? "Try Stub Plus free" : "Get Stub Plus"}
              {billing ? null : (
                <span className="ml-auto rounded-full bg-card px-1.5 py-0.5 text-[0.65rem] font-normal text-muted-foreground">Soon</span>
              )}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {billing && trial ? "7 days free. AI receipt scanning, budgets and exports." : "AI receipt scanning, budgets and exports."}
            </p>
          </Link>
        )}
        <div className={cn("flex items-center gap-2.5 border-t px-1 pt-4", plus && "mt-auto")}>
          <Avatar name={user.name} image={user.image} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{user.name || "You"}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={signOut}
            aria-label="Sign out"
            title="Sign out"
            className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:scale-95"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </aside>

      {/* Mobile top bar + bottom tabs */}
      <div className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between border-b bg-card/90 px-4 backdrop-blur-md md:hidden">
        <Link href="/overview" aria-label="Stub home">
          <Logo />
        </Link>
        <div className="flex items-center gap-2">
          {plus ? null : (
            <Link
              href="/plus"
              className="inline-flex h-8 items-center gap-1 rounded-full border bg-carbon-wash/50 px-2.5 text-xs font-medium text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:scale-95"
            >
              <Sparkles className="size-3.5" />
              Plus
            </Link>
          )}
          {helpEnabled ? (
            <button
              type="button"
              onClick={toggleHelp}
              aria-controls="help-chat"
              aria-label="Help"
              className="flex size-9 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:scale-95"
            >
              <LifeBuoy className="size-5" />
            </button>
          ) : null}
          <Link href="/settings" aria-label="Settings" className="rounded-full focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
            <Avatar name={user.name} image={user.image} />
          </Link>
        </div>
      </div>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 items-center border-t bg-card/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
      >
        {items.slice(0, 2).map((it) => (
          <MobileTab key={it.href} {...it} active={isActive(it.href)} onClick={monthLink(it.href)} />
        ))}
        <button
          type="button"
          onClick={() => setAddOpen((o) => !o)}
          aria-label={addOpen ? "Close add menu" : "Add"}
          aria-expanded={addOpen}
          aria-controls="mobile-add-menu"
          className="mx-auto -mt-5 flex size-13 cursor-pointer items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-float transition-transform duration-150 ease-(--ease-spring) focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:scale-95"
        >
          <Plus className={cn("size-6 transition-transform duration-200", addOpen && "rotate-45")} />
        </button>
        {items.slice(2, 5).filter((it) => it.href !== "/categories").map((it) => (
          <MobileTab key={it.href} {...it} active={isActive(it.href)} onClick={monthLink(it.href)} />
        ))}
      </nav>
      {addOpen ? (
        <>
          <div className="fixed inset-0 z-20 bg-foreground/20 backdrop-blur-[2px] md:hidden" onClick={() => setAddOpen(false)} aria-hidden />
          <div
            id="mobile-add-menu"
            role="menu"
            aria-label="Add"
            className="fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 rounded-2xl border bg-card p-1.5 shadow-float md:hidden"
          >
            <AddChoice icon={Plus} title="Add expense" hint="Type in a purchase or return" onClick={() => choose(() => open({ mode: "new" }))} />
            <AddChoice icon={Camera} title="Scan receipt" hint="Take a photo, Stub fills it in" onClick={() => choose(() => open({ mode: "new", scan: true }))} />
            <AddChoice icon={FileUp} title="Import statement" hint="PDF, CSV or Excel from your bank" onClick={() => choose(() => router.push("/import"))} />
          </div>
        </>
      ) : null}
    </>
  );
}

function AddChoice({
  icon: Icon,
  title,
  hint,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:bg-muted"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-carbon-wash text-primary">
        <Icon className="size-4.5" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
    </button>
  );
}

function MobileTab({
  href,
  label,
  icon: Icon,
  active,
  onClick,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex flex-col items-center gap-0.5 rounded-lg py-1 text-[0.68rem] transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        active ? "text-primary" : "text-muted-foreground",
      )}
    >
      <Icon className="size-5" />
      {label}
    </Link>
  );
}

function Avatar({ name, image }: { name: string; image: string | null }) {
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={image} alt="" className="size-8 shrink-0 rounded-full border object-cover" />;
  }
  const initials = (name || "?")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-carbon-wash text-xs font-medium text-primary">
      {initials}
    </span>
  );
}

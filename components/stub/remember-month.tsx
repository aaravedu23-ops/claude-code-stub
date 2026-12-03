"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { monthKey } from "@/lib/format";

/**
 * Per-tab memory of the month being viewed, shared by Overview, Expenses and Insights.
 * Cleared when the tab closes.
 */
const KEY = "stub:month";

/** Pages that show one month at a time and follow the remembered month. */
export const MONTH_PAGES = ["/overview", "/expenses", "/insights"];

export function rememberedMonth(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/**
 * Keeps a month page on the month you were looking at while the tab stays open. A month in the URL is
 * remembered; arriving without one goes back to the remembered month, or this month (by the
 * browser's own clock) in a fresh tab.
 */
export function RememberMonth({ shown }: { shown: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const fromUrl = params.get("month");

  useEffect(() => {
    if (fromUrl) {
      try {
        sessionStorage.setItem(KEY, fromUrl);
      } catch {
        // Storage can be off (private mode); the page still works, it just won't remember.
      }
      return;
    }
    const target = rememberedMonth() ?? monthKey(new Date());
    if (target !== shown) {
      const next = new URLSearchParams(params.toString());
      next.set("month", target);
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    }
  }, [fromUrl, shown, params, pathname, router]);

  return null;
}

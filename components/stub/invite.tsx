"use client";

import { Check, Copy } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

/** Uses a pending invite right after sign-up, then refreshes so the free week shows. */
export function ClaimInvite() {
  const router = useRouter();
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    fetch("/api/invite/claim", { method: "POST" })
      .then((r) => r.json())
      .then((b) => b?.claimed && router.refresh())
      .catch(() => null);
  }, [router]);
  return null;
}

/** The user's invite link with a copy button (or the phone's share sheet). */
export function InviteLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    const share = typeof navigator !== "undefined" && "share" in navigator && window.matchMedia("(pointer: coarse)").matches;
    if (share) {
      await navigator.share({ title: "Stub", text: "Track your spending with Stub. Sign up with my link and get a week of Stub Plus free:", url }).catch(() => null);
      return;
    }
    await navigator.clipboard.writeText(url).catch(() => null);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <code className="num min-w-0 flex-1 truncate rounded-lg border bg-background px-3 py-2 text-sm">{url}</code>
      <Button variant="outline" className="bg-card" onClick={copy}>
        {copied ? <Check /> : <Copy />}
        {copied ? "Copied" : "Copy link"}
      </Button>
    </div>
  );
}

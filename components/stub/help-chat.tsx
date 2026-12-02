"use client";

import { Loader2, SendHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Msg = { role: "user" | "assistant"; content: string };

const TOGGLE = "stub:help-toggle";

/** Opens or closes the help panel from anywhere (the nav's Help buttons call this). */
export function toggleHelp() {
  dispatchEvent(new Event(TOGGLE));
}

const STARTERS = [
  "My bank statement won't import",
  "How do returns work?",
  "How do I add a category with a budget?",
  "I'm not getting monthly emails",
];

/** The help chat panel on every signed-in page. Opened from the Help item in the nav. */
export function HelpChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, open]);

  useEffect(() => {
    const onToggle = () => setOpen((o) => !o);
    addEventListener(TOGGLE, onToggle);
    return () => removeEventListener(TOGGLE, onToggle);
  }, []);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    setError(null);
    setDraft("");
    const history: Msg[] = [...messages, { role: "user", content: question.slice(0, 2000) }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setBusy(true);
    try {
      const res = await fetch("/api/help", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Only the most recent turns are sent, to keep each question cheap.
        body: JSON.stringify({ messages: history.slice(-20) }),
      });
      if (!res.ok || !res.body) {
        const json = await res.json().catch(() => ({}));
        setMessages(history);
        setError(json.error ?? "Help chat isn't working right now. Try again soon.");
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let answer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        setMessages([...history, { role: "assistant", content: answer }]);
      }
      if (!answer.trim()) {
        setMessages(history);
        setError("No answer came back. Try asking again.");
      }
    } catch {
      setMessages(history);
      setError("Couldn't reach help chat. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {open ? (
        <section
          id="help-chat"
          role="dialog"
          aria-label="Help chat"
          className="fixed inset-x-3 top-16 bottom-24 z-40 flex flex-col overflow-hidden rounded-2xl border bg-card shadow-float md:inset-x-auto md:top-auto md:right-6 md:bottom-6 md:max-h-[min(38rem,calc(100dvh-3rem))] md:w-96"
        >
          <header className="flex items-center justify-between border-b px-4 py-3">
            <div>
              <p className="font-medium">Help</p>
              <p className="text-xs text-muted-foreground">Ask how to do something, or what went wrong.</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close help"
              className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <X className="size-4" />
            </button>
          </header>

          <div ref={listRef} className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4" aria-live="polite">
            {messages.length === 0 ? (
              <div className="flex flex-col gap-2">
                <p className="text-sm text-muted-foreground">Try one of these:</p>
                {STARTERS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void send(s)}
                    className="w-fit cursor-pointer rounded-xl border bg-background px-3 py-2 text-left text-sm hover:border-primary/40 hover:bg-carbon-wash/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    {s}
                  </button>
                ))}
              </div>
            ) : (
              messages.map((m, i) => (
                <div
                  key={i}
                  className={cn(
                    "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap",
                    m.role === "user" ? "self-end bg-primary text-primary-foreground" : "self-start bg-muted text-foreground",
                  )}
                >
                  {m.content || (
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="size-3.5 animate-spin" /> Thinking…
                    </span>
                  )}
                </div>
              ))
            )}
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
          </div>

          <form
            className="flex items-end gap-2 border-t p-3"
            onSubmit={(e) => {
              e.preventDefault();
              void send(draft);
            }}
          >
            <label htmlFor="help-input" className="sr-only">
              Your question
            </label>
            <textarea
              id="help-input"
              ref={inputRef}
              rows={1}
              value={draft}
              maxLength={2000}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send(draft);
                }
              }}
              placeholder="Ask a question…"
              className="max-h-32 min-h-10 flex-1 resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            <button
              type="submit"
              disabled={busy || !draft.trim()}
              aria-label="Send"
              className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-primary text-primary-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <SendHorizontal className="size-4" />}
            </button>
          </form>
          <p className="px-4 pb-3 text-[0.7rem] text-muted-foreground">Answers come from AI and can be wrong. Never share passwords or full card numbers.</p>
        </section>
      ) : null}
    </>
  );
}

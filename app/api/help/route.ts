import Anthropic from "@anthropic-ai/sdk";
import { isPlus } from "@/lib/plan";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { HELP_GUIDE } from "@/lib/help-guide";
import { getSession } from "@/lib/session";

export const maxDuration = 60;

const body = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(2000) }))
    .min(1)
    .max(30),
});

// Best-effort cost guard: messages per person per hour, counted per server instance.
const LIMIT = 30;
const WINDOW_MS = 60 * 60 * 1000;
const recent = new Map<string, number[]>();

function overLimit(userId: string) {
  const now = Date.now();
  const times = (recent.get(userId) ?? []).filter((t) => now - t < WINDOW_MS);
  if (times.length >= LIMIT) return true;
  times.push(now);
  recent.set(userId, times);
  return false;
}

/** A few facts about the person's own setup, so answers can name their categories and cards. */
async function accountFacts(userId: string) {
  const [categories, cards, expenses, lastImport] = await Promise.all([
    prisma.category.findMany({ where: { userId, archived: false }, select: { name: true }, orderBy: { createdAt: "asc" } }),
    prisma.paymentCard.findMany({ where: { userId, archived: false }, select: { nickname: true, last4: true } }),
    prisma.transaction.count({ where: { userId } }),
    prisma.transaction.findFirst({ where: { userId, source: "statement" }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
  ]);
  return [
    `About this person's account (today is ${new Date().toISOString().slice(0, 10)}):`,
    `- Categories: ${categories.map((c) => c.name).join(", ") || "none"}`,
    `- Saved cards: ${cards.map((c) => `${c.nickname} (ending ${c.last4})`).join(", ") || "none yet"}`,
    `- Expenses logged: ${expenses}`,
    `- Last statement import: ${lastImport ? lastImport.createdAt.toISOString().slice(0, 10) : "never"}`,
  ].join("\n");
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: "Sign in to use help chat." }, { status: 401 });
  if (process.env.HELP_CHAT !== "on" || !(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN)) {
    return Response.json({ error: "Help chat isn't set up on this server yet." }, { status: 503 });
  }

  if (!(await isPlus(session.user.id))) return Response.json({ error: "Help chat is part of Stub Plus." }, { status: 402 });

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Messages must be under 2,000 characters." }, { status: 400 });
  const messages = parsed.data.messages;
  if (messages[messages.length - 1].role !== "user") return Response.json({ error: "Send a question first." }, { status: 400 });
  if (overLimit(session.user.id)) {
    return Response.json({ error: "That's a lot of questions for one hour. Try again a bit later." }, { status: 429 });
  }

  const facts = await accountFacts(session.user.id);
  const client = new Anthropic();
  // Haiku 5.5: fast and cheap for help questions. Set HELP_MODEL to use another model.
  const stream = client.messages.stream({
    model: process.env.HELP_MODEL || "claude-haiku-5-5",
    max_tokens: 2000,
    output_config: { effort: "low" },
    // The guide is identical on every request, so it's cached; the account facts come after it.
    system: [
      { type: "text", text: HELP_GUIDE, cache_control: { type: "ephemeral" } },
      { type: "text", text: facts },
    ],
    messages,
  });

  const encoder = new TextEncoder();
  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      let wrote = false;
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            wrote = true;
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal" && !wrote) {
          controller.enqueue(encoder.encode("Sorry, I can't help with that one. Try asking about using Stub."));
        } else if (final.stop_reason === "max_tokens") {
          controller.enqueue(encoder.encode("\n\n(That answer got cut off. Ask me to continue.)"));
        }
      } catch (e) {
        if (e instanceof Anthropic.RateLimitError) {
          controller.enqueue(encoder.encode(wrote ? "" : "Help chat is busy right now. Try again in a minute."));
        } else if (e instanceof Anthropic.APIError) {
          console.error("Help chat failed", e.status, e.message);
          controller.enqueue(encoder.encode(wrote ? "\n\n(Connection lost.)" : "Help chat isn't working right now. Try again soon."));
        } else {
          console.error("Help chat failed", e);
          controller.enqueue(encoder.encode(wrote ? "\n\n(Connection lost.)" : "Something went wrong. Try again."));
        }
      } finally {
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(readable, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

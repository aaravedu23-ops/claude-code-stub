import "server-only";

/**
 * Which Claude model each AI feature uses. Override with the env vars on Vercel.
 * Receipts: Haiku 5.5, fast and cheap enough to give free scans.
 * PDF statements: Sonnet 5.5, so long statements are read accurately.
 */
export const RECEIPT_MODEL = process.env.RECEIPT_MODEL || "claude-haiku-5-5";
export const STATEMENT_MODEL = process.env.STATEMENT_MODEL || "claude-sonnet-5-5";

/** Models that accept the server-side fallback (a declined request is retried on another model). */
const FALLBACK_MODELS = /^claude-(?:fable-5-[12]|opus-5-5|opus-5|sonnet-5-5)$/;

/** Extra request fields for the fallback, only on models that support it (Haiku doesn't). */
export function fallbackFor(model: string) {
  return FALLBACK_MODELS.test(model)
    ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
    : {};
}

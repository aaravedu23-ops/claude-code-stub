/**
 * The one labelled sample statement the landing page sorts.
 * Every total and the insight sentence are computed from these rows, nothing is typed in by hand.
 */

export type CatKey = "groceries" | "dining" | "shopping" | "transport" | "bills";

export const CATS: { key: CatKey; name: string; icon: string; color: string }[] = [
  { key: "groceries", name: "Groceries", icon: "cart", color: "#1baf7a" },
  { key: "dining", name: "Dining", icon: "utensils", color: "#eb6834" },
  { key: "shopping", name: "Shopping", icon: "bag", color: "#6250d6" },
  { key: "transport", name: "Transport", icon: "car", color: "#2a78d6" },
  { key: "bills", name: "Bills", icon: "zap", color: "#eda100" },
];

export type Row = {
  date: string;
  merchant: string;
  /** Cents. Negative is money back. */
  amount: number;
  cat: CatKey;
  /** Already saved from a scanned receipt, so the import skips it. */
  matched?: boolean;
};

export const STATEMENT: Row[] = [
  { date: "Oct 02", merchant: "Costco", amount: 11248, cat: "groceries" },
  { date: "Oct 04", merchant: "PG&E", amount: 8930, cat: "bills" },
  { date: "Oct 05", merchant: "Blue Bottle Coffee", amount: 675, cat: "dining" },
  { date: "Oct 08", merchant: "Metro card reload", amount: 4000, cat: "transport" },
  { date: "Oct 11", merchant: "Shell", amount: 1840, cat: "transport" },
  { date: "Oct 12", merchant: "Uniqlo", amount: 12999, cat: "shopping" },
  { date: "Oct 15", merchant: "Tacos El Gordo", amount: 2350, cat: "dining" },
  { date: "Oct 16", merchant: "Trader Joe's", amount: 2655, cat: "groceries", matched: true },
  { date: "Oct 17", merchant: "Uniqlo return", amount: -4800, cat: "shopping" },
  { date: "Oct 21", merchant: "Whole Foods", amount: 6412, cat: "groceries" },
  { date: "Oct 24", merchant: "Spotify", amount: 1199, cat: "bills" },
  { date: "Oct 27", merchant: "Sweetgreen", amount: 1585, cat: "dining" },
];

export const usd = (cents: number) =>
  (cents < 0 ? "-" : "") +
  "$" +
  (Math.abs(cents) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Net per category. The matched row counts once: it is already in from the receipt. */
export const TOTALS = CATS.map((c) => ({
  ...c,
  total: STATEMENT.filter((r) => r.cat === c.key).reduce((s, r) => s + r.amount, 0),
}));

/** Where each row ends up when the statement sorts: its column and its height in the stack. */
export const SLOTS = (() => {
  const seen: Record<string, number> = {};
  return STATEMENT.map((r) => {
    const col = CATS.findIndex((c) => c.key === r.cat);
    const k = seen[r.cat] ?? 0;
    seen[r.cat] = k + 1;
    return { col, k };
  });
})();

const top = [...TOTALS].sort((a, b) => b.total - a.total)[0];
const back = STATEMENT.filter((r) => r.amount < 0);
const backTotal = -back.reduce((s, r) => s + r.amount, 0);

export const INSIGHT = `${top.name} was your biggest category at ${usd(top.total)}, and you got ${usd(backTotal)} back from ${back.length} ${back.length === 1 ? "return" : "returns"}.`;

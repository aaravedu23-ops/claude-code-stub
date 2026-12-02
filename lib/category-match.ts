/**
 * Turns a category label printed in a bank file ("Food & Drink", "Merchandise & Supplies-Groceries",
 * "GAS") into one of the person's categories, or a clean name for a new one. Pure, so the review
 * screen and the import agree.
 */

import { CATEGORY_COLORS } from "@/lib/catalog";

type Category = { id: string; name: string };

export type ResolvedCategory = { categoryId: string; newCategory: null } | { categoryId: null; newCategory: string };

/** Labels that say nothing about what was bought. */
const MEANINGLESS = /^(?:|-+|n\/?a|none|null|uncategori[sz]ed|unknown|misc|miscellaneous|general|other expenses?|not categori[sz]ed|pending|payment|payments|transfer|transfers|credit|debit|deposit)$/i;

/** Common bank labels and the default category that means the same thing. */
const ALIASES: [RegExp, string][] = [
  [/^(?:groceries|grocery|supermarkets?|grocery stores?|food and groceries)$/, "Groceries"],
  [/^(?:dining|food and drinks?|food|restaurants?|dining out|fast food|coffee shops?|bars?|food and dining|eating out|takeout)$/, "Dining"],
  [/^(?:transport|transportation|gas|gas stations?|fuel|automotive|auto|auto and transport|parking|tolls|rideshare|public transportation|transit|taxi|car)$/, "Transport"],
  [/^(?:shopping|merchandise|merchandise and supplies|general merchandise|retail|clothing|apparel|electronics|department stores?|online shopping)$/, "Shopping"],
  [/^(?:bills|bills and utilities|utilities|utility|phone|internet|cable|insurance|rent|mortgage|subscriptions?|communications?)$/, "Bills & utilities"],
  [/^(?:health|health and wellness|medical|healthcare|pharmacy|pharmacies|doctor|dentist|fitness|wellness|personal care)$/, "Health"],
  [/^(?:entertainment|movies|music|games|gaming|streaming|recreation|events|arts and entertainment)$/, "Entertainment"],
  [/^(?:travel|airfare|airlines?|lodging|hotels?|vacation|travel and transportation)$/, "Travel"],
  [/^(?:other|everything else|uncategorizable)$/, "Other"],
];

/** "Food & Drink" → "food and drink". */
function norm(s: string) {
  return s
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const singular = (s: string) => s.replace(/(?<=[a-z]{3})(?:ies)$/, "y").replace(/(?<=[a-z]{3})s$/, "");

/** How to show a label as a category name: tidy spacing, title case for SHOUTING, at most 40 characters. */
export function cleanCategoryName(label: string) {
  let s = label.replace(/\s+/g, " ").replace(/^[\s\-:|/]+|[\s\-:|/]+$/g, "").trim();
  if (s === s.toUpperCase() || s === s.toLowerCase()) {
    s = s.toLowerCase().replace(/(^|[\s\-/&(])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\bAnd\b/g, "and");
  }
  return s.slice(0, 40).trim();
}

/**
 * Amex prints "Group-Detail" ("Restaurant-Bar & Café"), others print "Group > Detail" or "Group: Detail".
 * Try the specific part first, then the whole label, then the group.
 */
function candidates(label: string) {
  const parts = label.split(/\s*(?:>|:|\||\s\/\s)\s*|(?<=[A-Za-z]{3})-(?=[A-Z])/).filter(Boolean);
  // A vague detail ("Other Services") says less than its group ("Business Services").
  const detail = parts[parts.length - 1];
  const list = parts.length > 1 ? (/^other\b/i.test(detail) ? [parts[0], label] : [detail, label, parts[0]]) : [label];
  return [...new Set(list.map((p) => p.trim()).filter(Boolean))];
}

export function resolveCategoryLabel(label: string | null | undefined, categories: Category[]): ResolvedCategory | null {
  const raw = (label ?? "").replace(/\s+/g, " ").trim();
  if (!raw || MEANINGLESS.test(norm(raw))) return null;

  const byKey = new Map<string, string>();
  for (const c of categories) {
    byKey.set(norm(c.name), c.id);
    byKey.set(singular(norm(c.name)), c.id);
  }
  const find = (name: string) => byKey.get(norm(name)) ?? byKey.get(singular(norm(name))) ?? null;

  const options = candidates(raw);
  // 1. The person already has a category with this name.
  for (const p of options) {
    const id = find(p);
    if (id) return { categoryId: id, newCategory: null };
  }
  // 2. A bank's word for one of the default categories they have ("Food & Drink" → Dining).
  for (const p of options) {
    const key = norm(p);
    const alias = ALIASES.find(([re]) => re.test(key) || re.test(singular(key)));
    if (alias) {
      const id = find(alias[1]);
      if (id) return { categoryId: id, newCategory: null };
    }
  }
  // 3. Something new: keep the file's own wording (the specific part when there is one).
  const name = cleanCategoryName(options[0]);
  if (!name || MEANINGLESS.test(norm(name))) return null;
  return { categoryId: null, newCategory: name };
}

/** An icon for a category made from a file label. */
export function iconForCategory(name: string) {
  const n = norm(name);
  const rules: [RegExp, string][] = [
    [/grocer|supermarket/, "cart"],
    [/coffee|cafe/, "coffee"],
    [/food|dining|restaurant|drink|bar|takeout/, "utensils"],
    [/gas|fuel/, "fuel"],
    [/auto|car|transport|transit|parking|taxi|ride/, "car"],
    [/cloth|apparel|fashion|shoe/, "shirt"],
    [/shop|merchandise|retail|store/, "bag"],
    [/bill|utilit|electric|internet|phone|cable/, "zap"],
    [/health|medical|pharma|doctor|dental|wellness/, "heart"],
    [/gym|fitness|sport/, "gym"],
    [/entertain|movie|music|game|stream/, "film"],
    [/travel|air|hotel|lodging|vacation/, "plane"],
    [/home|house|rent|mortgage|furnish|garden/, "house"],
    [/gift|donat|charit/, "gift"],
    [/educat|school|tuition|course/, "school"],
    [/book/, "book"],
    [/pet|vet/, "paw"],
    [/kid|child|baby/, "baby"],
    [/repair|service|maintenance|hardware/, "tools"],
    [/mobile|electronic|tech|software/, "phone"],
  ];
  return rules.find(([re]) => re.test(n))?.[1] ?? "other";
}

/** A color for the next new category: the first palette color not already used, then round the palette. */
export function colorForCategory(used: string[], index: number) {
  const palette = CATEGORY_COLORS.slice(0, -1); // the last is the grey kept for "Other"
  const free = palette.filter((c) => !used.map((u) => u.toLowerCase()).includes(c.toLowerCase()));
  const pool = free.length ? free : palette;
  return pool[index % pool.length];
}

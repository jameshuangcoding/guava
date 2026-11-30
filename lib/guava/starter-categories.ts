import type { Cat, Txn } from "./types";

// Suggested top-level categories, so a new workspace doesn't start from a
// blank Categories page. Each one lists the Plaid `personal_finance_category`
// codes (https://plaid.com/documents/pfc-taxonomy-all.csv) it would cover,
// either a primary code (FOOD_AND_DRINK) or a detailed one
// (FOOD_AND_DRINK_GROCERIES). The most specific code wins, so groceries count
// toward Groceries, not Dining.

export type StarterCategory = {
  name: string;
  color: string;
  plaidCodes: string[];
};

export const STARTER_CATEGORIES: StarterCategory[] = [
  {
    name: "Groceries",
    color: "oklch(0.62 0.15 145)",
    plaidCodes: ["FOOD_AND_DRINK_GROCERIES"],
  },
  {
    name: "Dining",
    color: "oklch(0.646 0.222 41.116)",
    plaidCodes: ["FOOD_AND_DRINK"],
  },
  {
    name: "Transport",
    color: "oklch(0.398 0.07 227.392)",
    plaidCodes: ["TRANSPORTATION", "GENERAL_SERVICES_AUTOMOTIVE"],
  },
  {
    name: "Housing",
    color: "oklch(0.5 0.09 60)",
    plaidCodes: ["RENT_AND_UTILITIES_RENT", "HOME_IMPROVEMENT"],
  },
  {
    name: "Utilities",
    color: "oklch(0.6 0.118 184.704)",
    plaidCodes: ["RENT_AND_UTILITIES"],
  },
  {
    name: "Shopping",
    color: "oklch(0.6 0.2 15)",
    plaidCodes: ["GENERAL_MERCHANDISE"],
  },
  // Plaid has no subscription category (streaming lands in ENTERTAINMENT).
  { name: "Subscriptions", color: "oklch(0.6 0.2 300)", plaidCodes: [] },
  { name: "Health", color: "oklch(0.6 0.16 250)", plaidCodes: ["MEDICAL"] },
  {
    name: "Entertainment",
    color: "oklch(0.769 0.188 70.08)",
    plaidCodes: ["ENTERTAINMENT"],
  },
  { name: "Travel", color: "oklch(0.65 0.13 210)", plaidCodes: ["TRAVEL"] },
  {
    name: "Personal care",
    color: "oklch(0.7 0.14 350)",
    plaidCodes: ["PERSONAL_CARE"],
  },
  {
    name: "Gifts and donations",
    color: "oklch(0.828 0.189 84.429)",
    plaidCodes: [
      "GOVERNMENT_AND_NON_PROFIT_DONATIONS",
      "GENERAL_MERCHANDISE_GIFTS_AND_NOVELTIES",
    ],
  },
  { name: "Fees", color: "oklch(0.55 0.02 260)", plaidCodes: ["BANK_FEES"] },
];

/** Category names compare case- and space-insensitively. */
export const nameKey = (name: string) => name.trim().toLowerCase();

/** Which starter category a Plaid code belongs to, by its most specific code. */
export function starterFor(
  bankCategory: string,
  starters: StarterCategory[] = STARTER_CATEGORIES,
): StarterCategory | null {
  let best: StarterCategory | null = null;
  let bestLength = 0;
  for (const starter of starters) {
    for (const code of starter.plaidCodes) {
      const matches =
        bankCategory === code || bankCategory.startsWith(`${code}_`);
      if (matches && code.length > bestLength) {
        best = starter;
        bestLength = code.length;
      }
    }
  }
  return best;
}

export type StarterSuggestion = StarterCategory & {
  /** Spending expenses with a matching bank category. */
  count: number;
  /** Ticked when the list opens. */
  checked: boolean;
};

/**
 * The starter categories the workspace doesn't have yet (by name), with how
 * many imported expenses each would cover.
 *
 * Without bank imports, every suggestion is ticked, in the list's order. With
 * them, the ones that would cover expenses come first, most first, and only
 * those are ticked. Counts are by bank category only: an expense keeps the
 * category the user gave it.
 */
export function starterSuggestions(
  cats: Pick<Cat, "name">[],
  txns: Pick<Txn, "bankCategory" | "spending">[],
): StarterSuggestion[] {
  const taken = new Set(cats.map((c) => nameKey(c.name)));
  const missing = STARTER_CATEGORIES.filter((s) => !taken.has(nameKey(s.name)));

  const counts = new Map<string, number>();
  let imported = false;
  for (const t of txns) {
    if (!t.bankCategory || !t.spending) continue;
    imported = true;
    // Match against the full list, so groceries never count toward Dining
    // just because the workspace already has Groceries.
    const starter = starterFor(t.bankCategory);
    if (starter && !taken.has(nameKey(starter.name)))
      counts.set(starter.name, (counts.get(starter.name) ?? 0) + 1);
  }

  const list = missing.map((s) => {
    const count = counts.get(s.name) ?? 0;
    return { ...s, count, checked: !imported || count > 0 };
  });
  // Array.prototype.sort is stable, so ties keep the list's order.
  return imported ? list.sort((a, b) => b.count - a.count) : list;
}

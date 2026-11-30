import { describe, expect, it } from "vitest";

import { isCategoryColor } from "./colors";
import {
  STARTER_CATEGORIES,
  nameKey,
  starterFor,
  starterSuggestions,
} from "./starter-categories";

const bank = (bankCategory: string, spending = true) => ({
  bankCategory,
  spending,
});
const typed = { bankCategory: null, spending: true };

describe("STARTER_CATEGORIES", () => {
  it("has unique names that fit, and distinct valid colors", () => {
    const names = STARTER_CATEGORIES.map((s) => nameKey(s.name));
    const colors = STARTER_CATEGORIES.map((s) => s.color);
    expect(new Set(names).size).toBe(names.length);
    expect(new Set(colors).size).toBe(colors.length);
    for (const s of STARTER_CATEGORIES) {
      expect(s.name.length).toBeLessThanOrEqual(24);
      expect(isCategoryColor(s.color)).toBe(true);
    }
  });
});

describe("starterFor", () => {
  it("prefers the most specific code", () => {
    expect(starterFor("FOOD_AND_DRINK_GROCERIES")?.name).toBe("Groceries");
    expect(starterFor("FOOD_AND_DRINK_COFFEE")?.name).toBe("Dining");
    expect(starterFor("RENT_AND_UTILITIES_RENT")?.name).toBe("Housing");
    expect(starterFor("RENT_AND_UTILITIES_INTERNET_AND_CABLE")?.name).toBe(
      "Utilities",
    );
    expect(starterFor("GENERAL_MERCHANDISE_GIFTS_AND_NOVELTIES")?.name).toBe(
      "Gifts and donations",
    );
    expect(starterFor("GENERAL_MERCHANDISE_ELECTRONICS")?.name).toBe(
      "Shopping",
    );
  });

  it("only matches whole code segments", () => {
    expect(starterFor("TRAVELING_CIRCUS")).toBeNull();
    expect(starterFor("TRANSFER_OUT_ACCOUNT_TRANSFER")).toBeNull();
  });
});

describe("starterSuggestions", () => {
  it("ticks every suggestion, in order, without bank imports", () => {
    const list = starterSuggestions([], [typed]);
    expect(list.map((s) => s.name)).toEqual(
      STARTER_CATEGORIES.map((s) => s.name),
    );
    expect(list.every((s) => s.checked && s.count === 0)).toBe(true);
  });

  it("skips names the workspace already has, ignoring case", () => {
    const list = starterSuggestions(
      [{ name: "groceries" }, { name: " DINING " }],
      [],
    );
    const names = list.map((s) => s.name);
    expect(names).not.toContain("Groceries");
    expect(names).not.toContain("Dining");
    expect(names).toHaveLength(STARTER_CATEGORIES.length - 2);
  });

  it("orders and ticks by imported spending", () => {
    const list = starterSuggestions(
      [],
      [
        bank("FOOD_AND_DRINK_RESTAURANT"),
        bank("FOOD_AND_DRINK_COFFEE"),
        bank("FOOD_AND_DRINK_GROCERIES"),
        bank("TRAVEL_FLIGHTS"),
        bank("TRAVEL_FLIGHTS"),
        bank("TRAVEL_LODGING"),
        // Not spending, so not counted.
        bank("TRAVEL_FLIGHTS", false),
        typed,
      ],
    );
    expect(list.slice(0, 3).map((s) => [s.name, s.count])).toEqual([
      ["Travel", 3],
      ["Dining", 2],
      ["Groceries", 1],
    ]);
    expect(list.filter((s) => s.checked).map((s) => s.name)).toEqual([
      "Travel",
      "Dining",
      "Groceries",
    ]);
    // The rest keep the list's order.
    expect(list[3].name).toBe("Transport");
  });

  it("doesn't count an existing category's expenses toward another", () => {
    const list = starterSuggestions(
      [{ name: "Groceries" }],
      [bank("FOOD_AND_DRINK_GROCERIES")],
    );
    expect(list.find((s) => s.name === "Dining")?.count).toBe(0);
  });
});

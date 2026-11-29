import { describe, expect, it } from "vitest";

import { CLEARED_FILTERS } from "@/lib/guava/selectors";

import { activeFilterKeys, activeFilters } from "./filter-state";

const today = "2026-11-29";
const chips = (date: (typeof CLEARED_FILTERS)["date"]) =>
  activeFilters({ ...CLEARED_FILTERS, date }, new Map(), new Map(), today);

describe("date filter chip", () => {
  it("reads like “Date: Nov 3” for a day this year", () => {
    expect(chips({ day: "2026-11-03" })).toEqual([
      { key: "date", label: "Date: Nov 3", clear: { date: "all" } },
    ]);
  });

  it("adds the year for a day in another year", () => {
    expect(chips({ day: "2025-11-03" })[0].label).toBe("Date: Nov 3, 2025");
  });

  it("names presets and hides the cleared value", () => {
    expect(chips("7d")[0].label).toBe("Date: Last 7 days");
    expect(chips("all")).toEqual([]);
  });

  it("tints the Date column for a day", () => {
    expect(
      activeFilterKeys({ ...CLEARED_FILTERS, date: { day: "2026-11-03" } })
        .date,
    ).toBe(true);
  });
});

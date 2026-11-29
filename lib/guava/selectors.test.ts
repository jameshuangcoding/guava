import { describe, expect, it } from "vitest";

import { filterDay, matchesDate } from "./selectors";
import type { Txn } from "./types";

const on = (date: string) => ({ date }) as Txn;
const today = "2026-11-29";

describe("matchesDate", () => {
  it("matches only the day for a single-day filter", () => {
    const f = { day: "2026-11-03" };
    expect(matchesDate(on("2026-11-03"), f, today)).toBe(true);
    expect(matchesDate(on("2026-11-02"), f, today)).toBe(false);
    expect(matchesDate(on("2026-11-04"), f, today)).toBe(false);
  });

  it("matches a day outside every preset range", () => {
    expect(matchesDate(on("2024-02-29"), { day: "2024-02-29" }, today)).toBe(
      true,
    );
  });

  it("keeps the presets", () => {
    expect(matchesDate(on("2026-11-23"), "7d", today)).toBe(true);
    expect(matchesDate(on("2026-11-22"), "7d", today)).toBe(false);
    expect(matchesDate(on("2026-11-01"), "month", today)).toBe(true);
    expect(matchesDate(on("2026-10-31"), "month", today)).toBe(false);
    expect(matchesDate(on("2001-01-01"), "all", today)).toBe(true);
  });
});

describe("filterDay", () => {
  it("returns the day of a single-day filter only", () => {
    expect(filterDay({ day: "2026-11-03" })).toBe("2026-11-03");
    expect(filterDay("30d")).toBeNull();
  });
});

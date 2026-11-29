import { describe, expect, it } from "vitest";

import {
  dateParam,
  expensesDayHref,
  isCanonicalDateParam,
  parseDateParam,
  sameDateFilter,
  withDateParam,
} from "./filter-params";
import { DEFAULT_FILTERS } from "./selectors";

describe("parseDateParam", () => {
  it("reads a day", () => {
    expect(parseDateParam("2026-11-03")).toEqual({ day: "2026-11-03" });
  });

  it("reads the presets", () => {
    for (const p of ["7d", "30d", "month", "90d", "all"] as const)
      expect(parseDateParam(p)).toBe(p);
  });

  it("falls back to the default for missing or invalid values", () => {
    for (const v of [
      null,
      undefined,
      "",
      "yesterday",
      "2026-02-30",
      "2026-1-5",
      "2026-11-03T00:00",
      "ALL",
    ])
      expect(parseDateParam(v)).toBe(DEFAULT_FILTERS.date);
  });
});

describe("isCanonicalDateParam", () => {
  it("accepts no param, days and non-default presets", () => {
    for (const v of [null, "2026-11-03", "7d", "all"])
      expect(isCanonicalDateParam(v)).toBe(true);
  });

  it("rejects invalid values and the spelled-out default", () => {
    for (const v of ["", "yesterday", "2026-02-30", "ALL", "30d"])
      expect(isCanonicalDateParam(v)).toBe(false);
  });
});

describe("dateParam", () => {
  it("leaves the default out of the URL", () => {
    expect(dateParam(DEFAULT_FILTERS.date)).toBeNull();
  });

  it("round-trips presets and days", () => {
    for (const f of ["7d", "month", "90d", "all"] as const)
      expect(parseDateParam(dateParam(f))).toBe(f);
    expect(parseDateParam(dateParam({ day: "2028-02-29" }))).toEqual({
      day: "2028-02-29",
    });
  });
});

describe("sameDateFilter", () => {
  it("compares days by value", () => {
    expect(sameDateFilter({ day: "2026-11-03" }, { day: "2026-11-03" })).toBe(
      true,
    );
    expect(sameDateFilter({ day: "2026-11-03" }, { day: "2026-11-04" })).toBe(
      false,
    );
    expect(sameDateFilter("7d", "7d")).toBe(true);
    expect(sameDateFilter("7d", { day: "2026-11-03" })).toBe(false);
  });
});

describe("withDateParam", () => {
  it("sets or removes only the date param", () => {
    const params = new URLSearchParams("date=7d&x=1");
    expect(withDateParam(params, { day: "2026-11-03" }).toString()).toBe(
      "date=2026-11-03&x=1",
    );
    expect(withDateParam(params, DEFAULT_FILTERS.date).toString()).toBe("x=1");
    // The input isn't changed.
    expect(params.toString()).toBe("date=7d&x=1");
  });
});

describe("expensesDayHref", () => {
  it("links to Expenses filtered to the day", () => {
    expect(expensesDayHref("2026-11-03")).toBe("/expenses?date=2026-11-03");
  });
});

import { isDateKey } from "./dates";
import { DATE_FILTER_OPTIONS, DEFAULT_FILTERS } from "./selectors";
import type { DateFilter, DateKey } from "./types";

// Expenses filters that live in the URL, so other pages can link into a
// filtered view (`/expenses?date=2026-11-03`). Only the date filter does for
// now; the default (Last 30 days) is left out of the URL.

/** The query param that holds the Expenses date filter. */
export const DATE_PARAM = "date";

/**
 * A `date` param as a filter: a preset (`7d`, `month`, …) or a `YYYY-MM-DD`
 * day. Missing or invalid values fall back to the default filter.
 */
export function parseDateParam(value: string | null | undefined): DateFilter {
  if (value && isDateKey(value)) return { day: value };
  const preset = DATE_FILTER_OPTIONS.find(([v]) => v === value)?.[0];
  return preset ?? DEFAULT_FILTERS.date;
}

/** A date filter as its `date` param; null for the default (no param). */
export function dateParam(f: DateFilter): string | null {
  if (typeof f === "object") return f.day;
  return f === DEFAULT_FILTERS.date ? null : f;
}

/**
 * Whether a `date` param is already in its canonical form: missing, a valid
 * day, or a preset other than the default. Anything else (an invalid value,
 * or the default spelled out) should be rewritten with `dateParam`.
 */
export function isCanonicalDateParam(value: string | null): boolean {
  return value === dateParam(parseDateParam(value));
}

/** True when both filters are the same preset or the same day. */
export function sameDateFilter(a: DateFilter, b: DateFilter): boolean {
  return dateParam(a) === dateParam(b);
}

/**
 * `params` with the `date` param set for `f` (removed for the default),
 * other params kept.
 */
export function withDateParam(
  params: URLSearchParams,
  f: DateFilter,
): URLSearchParams {
  const next = new URLSearchParams(params);
  const value = dateParam(f);
  if (value) next.set(DATE_PARAM, value);
  else next.delete(DATE_PARAM);
  return next;
}

/** Link to Expenses showing only `day`. */
export function expensesDayHref(day: DateKey): string {
  return `/expenses?${DATE_PARAM}=${day}`;
}

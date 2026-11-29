"use client";

import { useState } from "react";

import { MonthCalendarGrid } from "@/components/guava/month-calendar-grid";
import { expensesDayHref } from "@/lib/guava/filter-params";
import { useDailyTotals, useSelectedMonth } from "@/lib/guava/store";
import type { DateKey } from "@/lib/guava/types";

import { dayDetail } from "../day-caption";
import { WidgetHeader } from "./widget-header";

/**
 * The selected month as a heat-shaded calendar; hover a day for details,
 * click it to see that day's expenses.
 */
export function MonthCalendarWidget() {
  const [month] = useSelectedMonth();
  const { daily } = useDailyTotals();
  const [hovered, setHovered] = useState<DateKey | null>(null);
  return (
    <>
      <WidgetHeader
        title="Monthly calendar"
        subtitle={
          hovered
            ? dayDetail(hovered, daily.get(hovered))
            : "Daily spend · darker means more · click a day for its expenses"
        }
      />
      <MonthCalendarGrid
        month={month}
        variant="widget"
        hoveredKey={hovered}
        onHoverChange={setHovered}
        dayHref={expensesDayHref}
        className="mt-4"
      />
    </>
  );
}

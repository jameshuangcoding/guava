import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

import {
  addDays,
  formatDayShort,
  formatLongDate,
  toKey,
} from "../../lib/guava/dates";

// Made up per run. "e2e" covers the letter and number rules.
const LOGIN = `e2e-${randomUUID()}`;

function uniqueEmail() {
  return `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

async function signUpAndConnect(page: Page) {
  await page.goto("/signup");
  await page.getByLabel("Full name").fill("Buzz Peterson");
  await page.getByLabel("Email").fill(uniqueEmail());
  await page.getByLabel("Password", { exact: true }).fill(LOGIN);
  await page.getByLabel("Confirm password", { exact: true }).fill(LOGIN);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/connect$/);
  await page
    .getByRole("textbox", { name: "Connection string" })
    .fill(process.env.WORKSPACE_URL_E2E_EXPENSES!);
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page).toHaveURL(/\/$/, { timeout: 30_000 });
}

async function addExpense(page: Page, name: string, date: string) {
  await page.getByRole("button", { name: "Add manual expense" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByLabel("Amount", { exact: true }).fill("12.34");
  await dialog.getByLabel("Date").fill(date);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
}

/** Adds the Monthly calendar widget unless it's already on the dashboard. */
async function showCalendarWidget(page: Page) {
  await page.getByRole("button", { name: "Add widget" }).first().click();
  const dialog = page.getByRole("dialog");
  const add = dialog
    .getByRole("listitem")
    .filter({ hasText: "Monthly calendar" })
    .getByRole("button", { name: "Add", exact: true });
  if (await add.isVisible()) await add.click();
  await dialog.getByRole("button", { name: "Done" }).click();
}

test("open a calendar day's expenses from the dashboard", async ({ page }) => {
  await signUpAndConnect(page);
  // The workspace database is shared between runs and retries: names are
  // unique.
  const today = toKey(new Date());
  const thatDay = `Mango ${randomUUID().slice(0, 8)}`;
  const otherDay = `Papaya ${randomUUID().slice(0, 8)}`;
  await page.goto("/expenses");
  await addExpense(page, thatDay, today);
  await addExpense(page, otherDay, addDays(today, -60));
  // Saved, not just shown.
  await page.reload();
  await expect(page.getByText(otherDay)).toBeVisible();

  await page.goto("/");
  await showCalendarWidget(page);
  const day = page.getByRole("link", {
    name: new RegExp(`^${formatLongDate(today)}, \\$`),
  });
  // Keyboard works too: focus the day and press Enter.
  await day.focus();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(new RegExp(`/expenses\\?date=${today}$`));
  const chip = `Date: ${formatDayShort(today)}`;
  await expect(page.getByText(chip, { exact: true })).toBeVisible();
  await expect(page.getByText(thatDay)).toBeVisible();
  // Even though it needs review, which otherwise shows whatever its date.
  await expect(page.getByText(otherDay)).toBeHidden();

  // Clearing the chip shows every date and keeps the URL in step.
  await page.getByRole("button", { name: `Remove filter ${chip}` }).click();
  await expect(page).toHaveURL(/\/expenses\?date=all$/);
  await expect(page.getByText(otherDay)).toBeVisible();
  await page.reload();
  await expect(page.getByText(otherDay)).toBeVisible();
  await expect(page.getByText(chip, { exact: true })).toBeHidden();
});

test("invalid date params fall back to the default", async ({ page }) => {
  await signUpAndConnect(page);
  await page.goto("/expenses?date=2026-02-30");
  await expect(
    page.getByText("Date: Last 30 days", { exact: true }),
  ).toBeVisible();
  // The bad value is dropped from the address bar.
  await expect(page).toHaveURL(/\/expenses$/);
  await page.goto("/expenses?date=7d");
  await expect(
    page.getByText("Date: Last 7 days", { exact: true }),
  ).toBeVisible();
});

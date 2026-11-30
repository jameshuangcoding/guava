import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { STARTER_CATEGORIES } from "../../lib/guava/starter-categories";
import { resetWorkspace } from "./reset-workspace";

// Made up per run. "e2e" covers the letter and number rules.
const LOGIN = `e2e-${randomUUID()}`;
const WORKSPACE = process.env.WORKSPACE_URL_E2E_CATEGORIES!;

test("add starter categories to an empty workspace", async ({ page }) => {
  // Needs a workspace with no categories, on every run and retry.
  await resetWorkspace(WORKSPACE);

  await page.goto("/signup");
  await page.getByLabel("Full name").fill("Buzz Peterson");
  await page
    .getByLabel("Email")
    .fill(`e2e-${Date.now()}-${randomUUID().slice(0, 6)}@example.com`);
  await page.getByLabel("Password", { exact: true }).fill(LOGIN);
  await page.getByLabel("Confirm password", { exact: true }).fill(LOGIN);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/connect$/);
  await page
    .getByRole("textbox", { name: "Connection string" })
    .fill(WORKSPACE);
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page).toHaveURL(/\/$/, { timeout: 30_000 });

  await page.goto("/categories");
  const main = page.getByRole("main");
  await expect(
    main.getByRole("heading", { name: "Start with suggested categories" }),
  ).toBeVisible();
  // No bank imports: every suggestion starts ticked.
  const all = STARTER_CATEGORIES.length;
  await expect(main.getByRole("checkbox", { checked: true })).toHaveCount(all);

  await main.getByRole("checkbox", { name: "Fees" }).click();
  // The page updates at once; wait for the save before reloading.
  const saved = page.waitForResponse(
    (r) => r.request().method() === "POST" && r.ok(),
  );
  await main.getByRole("button", { name: `Add ${all - 1} categories` }).click();
  await saved;

  await expect(main.getByText("Groceries", { exact: true })).toBeVisible();
  await expect(main.getByText("Fees", { exact: true })).toHaveCount(0);

  // Saved, and the rest are still on offer.
  await page.reload();
  await expect(main.getByText("Groceries", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Suggested" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("checkbox")).toHaveCount(1);
  await expect(dialog.getByRole("checkbox", { name: "Fees" })).toBeChecked();
  await dialog.getByRole("button", { name: "Add 1 category" }).click();
  await expect(dialog).toBeHidden();
  await expect(main.getByText("Fees", { exact: true })).toBeVisible();
  // Nothing left to suggest.
  await expect(page.getByRole("button", { name: "Suggested" })).toHaveCount(0);
});

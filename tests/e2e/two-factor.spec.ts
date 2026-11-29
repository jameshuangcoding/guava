import { createHmac, randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

// Made up per run. "e2e" covers the letter and number rules.
const LOGIN = `e2e-${randomUUID()}`;

function uniqueEmail() {
  return `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

/** RFC 4648 base32, as in the otpauth:// URI the app shows. */
function base32Decode(input: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const char of input.replace(/[\s=]/g, "").toUpperCase()) {
    bits += alphabet.indexOf(char).toString(2).padStart(5, "0");
  }
  const bytes = bits.match(/.{8}/g) ?? [];
  return Buffer.from(bytes.map((byte) => parseInt(byte, 2)));
}

/**
 * The code an authenticator app would show for `secret` right now (RFC 6238:
 * HMAC-SHA1, 30-second steps, 6 digits), so the test can play the phone.
 */
function totp(secret: string, now = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)));
  const hmac = createHmac("sha1", base32Decode(secret))
    .update(counter)
    .digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const value = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return value.toString().padStart(6, "0");
}

async function signUpAndConnect(page: Page, email: string) {
  await page.goto("/signup");
  await page.getByLabel("Full name").fill("Buzz Peterson");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(LOGIN);
  await page.getByLabel("Confirm password", { exact: true }).fill(LOGIN);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/connect$/);
  await page
    .getByRole("textbox", { name: "Connection string" })
    .fill(process.env.WORKSPACE_URL_E2E!);
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page).toHaveURL(/\/$/, { timeout: 30_000 });
}

async function logIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(LOGIN);
  await page.getByRole("button", { name: /log in/i }).click();
}

/** Signs out the way a user would, keeping a trusted-device cookie. */
async function logOut(page: Page) {
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);
}

async function backupCodes(page: Page): Promise<string[]> {
  const list = page.getByRole("list", { name: "Backup codes" });
  await expect(list.getByRole("listitem")).toHaveCount(10);
  return list.getByRole("listitem").allTextContents();
}

test("two-factor: enable, log in with a code or backup code, disable", async ({
  page,
}) => {
  const email = uniqueEmail();
  await signUpAndConnect(page, email);
  await page.goto("/settings/account");
  const main = page.getByRole("main");
  await expect(main.getByText("Off", { exact: true })).toBeVisible();

  // Set up: password, then a code from the "app".
  await page.getByRole("button", { name: "Set up" }).click();
  await page.getByLabel("Password", { exact: true }).fill("wrong-123");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("That password is incorrect.")).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill(LOGIN);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByAltText(/QR code/)).toBeVisible();
  const secret = (await page.getByTestId("two-factor-secret").textContent())!;

  const codeField = page.getByLabel("6-digit code from the app");
  await codeField.fill("12345");
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(
    page.getByText("Enter the 6-digit code from your app."),
  ).toBeVisible();
  await codeField.fill(totp(secret));
  await page.getByRole("button", { name: "Turn on" }).click();
  const firstCodes = await backupCodes(page);
  await page.getByRole("button", { name: "I’ve saved them" }).click();
  await expect(main.getByText("On", { exact: true })).toBeVisible();

  // Log in with the app's code.
  await page.context().clearCookies();
  await logIn(page, email);
  await expect(page).toHaveURL(/\/two-factor$/);
  await page.getByLabel("Authentication code").fill(totp(secret));
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL(/\/$/);

  // New backup codes replace the old ones.
  await page.goto("/settings/account");
  await page.getByRole("button", { name: "Regenerate backup codes" }).click();
  await page.getByLabel("Password", { exact: true }).fill(LOGIN);
  await page.getByRole("button", { name: "Regenerate codes" }).click();
  const codes = await backupCodes(page);
  expect(codes).not.toEqual(firstCodes);
  await page.getByRole("button", { name: "I’ve saved them" }).click();

  // Log in with a backup code. Old codes fail, and each code works once.
  await page.context().clearCookies();
  await logIn(page, email);
  await expect(page).toHaveURL(/\/two-factor$/);
  await page.getByRole("button", { name: "Use a backup code instead" }).click();
  const backupField = page.getByLabel("Backup code");
  const verify = page.getByRole("button", { name: "Verify" });
  await backupField.fill(firstCodes[0]);
  await verify.click();
  await expect(page.getByText(/backup code didn’t work/)).toBeVisible();
  await backupField.fill(codes[0]);
  await verify.click();
  await expect(page).toHaveURL(/\/$/);

  await page.context().clearCookies();
  await logIn(page, email);
  await expect(page).toHaveURL(/\/two-factor$/);
  await page.getByRole("button", { name: "Use a backup code instead" }).click();
  await backupField.fill(codes[0]);
  await verify.click();
  await expect(page.getByText(/backup code didn’t work/)).toBeVisible();

  // Trust this device: the next login skips the code.
  await page
    .getByRole("button", { name: "Use your authenticator app instead" })
    .click();
  await page.getByLabel("Authentication code").fill(totp(secret));
  await page.getByLabel("Trust this device for 30 days").check();
  await verify.click();
  await expect(page).toHaveURL(/\/$/);
  await logOut(page);
  await logIn(page, email);
  await expect(page).toHaveURL(/\/$/);

  // Disable: logging in only asks for the password again.
  await page.goto("/settings/account");
  await page.getByRole("button", { name: "Disable" }).click();
  await page.getByLabel("Password", { exact: true }).fill(LOGIN);
  await page.getByRole("button", { name: "Disable two-factor" }).click();
  await expect(
    page.getByText("Two-factor authentication is off."),
  ).toBeVisible();
  await expect(main.getByText("Off", { exact: true })).toBeVisible();

  await page.context().clearCookies();
  await logIn(page, email);
  await expect(page).toHaveURL(/\/$/);
});

test("the two-factor page needs a login in progress", async ({ page }) => {
  await page.goto("/two-factor");
  await expect(page).toHaveURL(/\/login$/);
});

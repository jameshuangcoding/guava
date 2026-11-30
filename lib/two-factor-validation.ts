// Shared by the two-factor forms (live validation) and the server actions in
// lib/two-factor-actions.ts and lib/auth-actions.ts.

/** Digits in an authenticator app code (Better Auth's default). */
export const TOTP_DIGITS = 6;

/** Backup codes look like "AbC12-dE34f": 5 letters or digits, a dash, 5 more. */
const BACKUP_CODE = /^[A-Za-z0-9]{5}-[A-Za-z0-9]{5}$/;

/** A typed code without the spaces or dashes some apps show ("123 456"). */
export function normalizeTotpCode(code: string): string {
  return code.replace(/[\s-]/g, "");
}

/** The field error for an authenticator app code, or "" when it's fine. */
export function totpCodeError(code: string): string {
  return new RegExp(`^\\d{${TOTP_DIGITS}}$`).test(normalizeTotpCode(code))
    ? ""
    : `Enter the ${TOTP_DIGITS}-digit code from your app.`;
}

/**
 * A typed backup code in the stored form: spaces dropped and the dash put
 * back if it was left out. Case is kept: backup codes are case-sensitive.
 */
export function normalizeBackupCode(code: string): string {
  const v = code.replace(/\s/g, "");
  return /^[A-Za-z0-9]{10}$/.test(v) ? `${v.slice(0, 5)}-${v.slice(5)}` : v;
}

/** The field error for a backup code, or "" when it's fine. */
export function backupCodeError(code: string): string {
  return BACKUP_CODE.test(normalizeBackupCode(code))
    ? ""
    : "Enter one of your backup codes, like abcde-12345.";
}

/**
 * The secret in an otpauth:// URI, in groups of four for typing into an app
 * by hand ("JBSW Y3DP …"). "" if the URI has none.
 */
export function totpSecretFromUri(uri: string): string {
  let secret: string | null = null;
  try {
    secret = new URL(uri).searchParams.get("secret");
  } catch {
    return "";
  }
  return (secret ?? "").match(/.{1,4}/g)?.join(" ") ?? "";
}

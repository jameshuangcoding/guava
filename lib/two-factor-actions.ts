"use server";

import { isAPIError } from "better-auth/api";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import QRCode from "qrcode";

import { getAuth } from "@/lib/auth";
import { PASSWORD_MAX } from "@/lib/auth-validation";
import { getCurrentUser } from "@/lib/current-user";
import {
  normalizeTotpCode,
  totpCodeError,
  totpSecretFromUri,
} from "@/lib/two-factor-validation";

// Settings > Account > Two-factor authentication. Each step asks for the
// password (or a code from the app), so a session left open on a shared
// computer can't turn it off or read new backup codes.

type Failure = {
  ok: false;
  /** Shown under the password field. */
  passwordError?: string;
  /** Shown under the code field. */
  codeError?: string;
  /** Shown above the submit button. */
  formError?: string;
};

export type TwoFactorSetup = {
  ok: true;
  /** The otpauth:// URI as an SVG QR code, for an <img> data URL. */
  qrSvg: string;
  /** The same secret, grouped for typing into an app by hand. */
  secret: string;
  /** Shown once setup is confirmed. */
  backupCodes: string[];
};

const GENERIC_ERROR = "Something went wrong. Try again in a moment.";
const SIGNED_OUT = "Your session ended. Log in again.";
const WRONG_PASSWORD = "That password is incorrect.";

/** Better Auth's error code, e.g. "INVALID_PASSWORD". */
function errorCode(error: unknown): string | undefined {
  return isAPIError(error) ? error.body?.code : undefined;
}

function str(input: unknown): string {
  return typeof input === "string" ? input : "";
}

function passwordOk(password: string) {
  return !!password && password.length <= PASSWORD_MAX;
}

/**
 * Step 1 of setup: checks the password and makes a new secret and backup
 * codes. 2FA stays off until `confirmTwoFactorSetup` gets a code made from
 * that secret, so a half-finished setup never locks anyone out.
 */
export async function startTwoFactorSetup(input: {
  password: string;
}): Promise<TwoFactorSetup | Failure> {
  const password = str(input?.password);
  const user = await getCurrentUser();
  if (!user) return { ok: false, formError: SIGNED_OUT };
  if (user.twoFactorEnabled) {
    return { ok: false, formError: "Two-factor authentication is already on." };
  }
  if (!passwordOk(password)) {
    return { ok: false, passwordError: WRONG_PASSWORD };
  }

  try {
    const result = await getAuth().api.enableTwoFactor({
      body: { password, method: "totp" },
      headers: await headers(),
    });
    if (result.method !== "totp") throw new Error("No TOTP URI returned");
    const { totpURI, backupCodes } = result;
    const qrSvg = await QRCode.toString(totpURI, {
      type: "svg",
      margin: 0,
      errorCorrectionLevel: "M",
    });
    return {
      ok: true,
      qrSvg,
      secret: totpSecretFromUri(totpURI),
      backupCodes,
    };
  } catch (error) {
    const code = errorCode(error);
    if (code === "INVALID_PASSWORD") {
      return { ok: false, passwordError: WRONG_PASSWORD };
    }
    console.error("startTwoFactorSetup failed", code ?? error);
    return { ok: false, formError: GENERIC_ERROR };
  }
}

/**
 * Step 2 of setup: a code from the app proves it was added, and turns 2FA
 * on. Better Auth swaps this browser's session for a new one.
 */
export async function confirmTwoFactorSetup(input: {
  code: string;
}): Promise<{ ok: true } | Failure> {
  const code = normalizeTotpCode(str(input?.code));
  const codeErr = totpCodeError(code);
  if (codeErr) return { ok: false, codeError: codeErr };
  if (!(await getCurrentUser())) return { ok: false, formError: SIGNED_OUT };

  try {
    await getAuth().api.verifyTOTP({
      body: { code },
      headers: await headers(),
    });
  } catch (error) {
    const errCode = errorCode(error);
    if (errCode === "INVALID_CODE") {
      return {
        ok: false,
        codeError: "That code didn’t work. Check the app and try again.",
      };
    }
    if (errCode === "TOTP_NOT_ENABLED") {
      return { ok: false, formError: "Setup expired. Start again." };
    }
    console.error("confirmTwoFactorSetup failed", errCode ?? error);
    return { ok: false, formError: GENERIC_ERROR };
  }
  refresh();
  return { ok: true };
}

/** Turns 2FA off and forgets the secret, backup codes and trusted devices. */
export async function disableTwoFactor(input: {
  password: string;
}): Promise<{ ok: true } | Failure> {
  const password = str(input?.password);
  if (!passwordOk(password)) {
    return { ok: false, passwordError: WRONG_PASSWORD };
  }
  if (!(await getCurrentUser())) return { ok: false, formError: SIGNED_OUT };

  try {
    await getAuth().api.disableTwoFactor({
      body: { password },
      headers: await headers(),
    });
  } catch (error) {
    const code = errorCode(error);
    if (code === "INVALID_PASSWORD") {
      return { ok: false, passwordError: WRONG_PASSWORD };
    }
    console.error("disableTwoFactor failed", code ?? error);
    return { ok: false, formError: GENERIC_ERROR };
  }
  refresh();
  return { ok: true };
}

/** Replaces every backup code with a fresh set; the old ones stop working. */
export async function regenerateBackupCodes(input: {
  password: string;
}): Promise<{ ok: true; backupCodes: string[] } | Failure> {
  const password = str(input?.password);
  if (!passwordOk(password)) {
    return { ok: false, passwordError: WRONG_PASSWORD };
  }
  if (!(await getCurrentUser())) return { ok: false, formError: SIGNED_OUT };

  try {
    const { backupCodes } = await getAuth().api.generateBackupCodes({
      body: { password },
      headers: await headers(),
    });
    return { ok: true, backupCodes };
  } catch (error) {
    const code = errorCode(error);
    if (code === "INVALID_PASSWORD") {
      return { ok: false, passwordError: WRONG_PASSWORD };
    }
    console.error("regenerateBackupCodes failed", code ?? error);
    return { ok: false, formError: GENERIC_ERROR };
  }
}

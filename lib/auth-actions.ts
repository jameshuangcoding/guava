"use server";

import { isAPIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getAuth } from "@/lib/auth";
import {
  confirmPasswordError,
  EMAIL_MAX,
  emailError,
  NAME_MAX,
  normalizeEmail,
  passwordOk,
} from "@/lib/auth-validation";
import { prisma } from "@/lib/prisma";
import {
  backupCodeError,
  normalizeBackupCode,
  normalizeTotpCode,
  totpCodeError,
} from "@/lib/two-factor-validation";

type AuthFormResult = {
  /** Shown in the red box above the submit button. */
  formError?: string;
  /** Two-factor step only: shown under the code field. */
  codeError?: string;
  /** Two-factor step only: the login expired, so start again at /login. */
  expired?: boolean;
  /** Signup only: the email belongs to an existing account. */
  emailTaken?: boolean;
};

const GENERIC_ERROR = "Something went wrong. Try again in a moment.";

/** Better Auth's error code, e.g. "INVALID_EMAIL_OR_PASSWORD". */
function errorCode(error: unknown): string | undefined {
  return isAPIError(error) ? error.body?.code : undefined;
}

/**
 * Whether an account exists for `email`. Powers the live "already exists"
 * check on signup and the "No account found" vs "Incorrect password" split on
 * login. This does reveal which emails are registered (account enumeration);
 * the design asks for it, and the signup form would reveal it anyway.
 */
export async function isEmailRegistered(email: string): Promise<boolean> {
  if (typeof email !== "string" || emailError(email)) return false;
  const user = await prisma.user.findUnique({
    where: { email: normalizeEmail(email) },
    select: { id: true },
  });
  return user !== null;
}

export async function logIn(input: {
  email: string;
  password: string;
  /** false: the session cookie ends when the browser closes. */
  rememberMe: boolean;
}): Promise<AuthFormResult> {
  const { email, password, rememberMe } = input;
  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    typeof rememberMe !== "boolean"
  ) {
    return { formError: GENERIC_ERROR };
  }
  if (emailError(email) || !password) return { formError: GENERIC_ERROR };

  let needsCode = false;
  try {
    const result = await getAuth().api.signInEmail({
      body: { email: normalizeEmail(email), password, rememberMe },
      headers: await headers(),
    });
    // 2FA is on and this browser isn't trusted: no session yet, only a
    // short-lived two-factor cookie that /two-factor exchanges for one.
    needsCode = "twoFactorRedirect" in result && !!result.twoFactorRedirect;
  } catch (error) {
    if (errorCode(error) === "INVALID_EMAIL_OR_PASSWORD") {
      // Better Auth answers the same for both cases; tell them apart here.
      return {
        formError: (await isEmailRegistered(email))
          ? "Incorrect password. Try again or reset it."
          : "No account found for that email. Check it or create an account.",
      };
    }
    console.error("logIn failed", error);
    return { formError: GENERIC_ERROR };
  }
  redirect(needsCode ? "/two-factor" : "/");
}

/**
 * The second login step for 2FA users: a code from their authenticator app,
 * or one of their backup codes (each works once). Better Auth reads the
 * two-factor cookie `logIn` set (valid 10 minutes, 5 tries), and locks the
 * account's codes for 15 minutes after 10 wrong ones in a row.
 */
export async function verifyTwoFactorLogin(input: {
  code: string;
  /** "backup": `code` is a backup code. */
  method: "totp" | "backup";
  /** Skip the code on this browser for 30 days. */
  trustDevice: boolean;
}): Promise<AuthFormResult> {
  const { code, method, trustDevice } = input;
  if (
    typeof code !== "string" ||
    (method !== "totp" && method !== "backup") ||
    typeof trustDevice !== "boolean"
  ) {
    return { formError: GENERIC_ERROR };
  }
  const backup = method === "backup";
  const value = backup ? normalizeBackupCode(code) : normalizeTotpCode(code);
  const codeErr = backup ? backupCodeError(value) : totpCodeError(value);
  if (codeErr) return { codeError: codeErr };

  try {
    const body = { code: value, trustDevice };
    const requestHeaders = await headers();
    if (backup) {
      await getAuth().api.verifyBackupCode({ body, headers: requestHeaders });
    } else {
      await getAuth().api.verifyTOTP({ body, headers: requestHeaders });
    }
  } catch (error) {
    switch (errorCode(error)) {
      case "INVALID_CODE":
        return {
          codeError: "That code didn’t work. Check the app and try again.",
        };
      case "INVALID_BACKUP_CODE":
        return {
          codeError: "That backup code didn’t work or was already used.",
        };
      case "INVALID_TWO_FACTOR_COOKIE":
      case "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE":
        return {
          expired: true,
          formError:
            "This login timed out or had too many tries. Log in again.",
        };
      case "ACCOUNT_TEMPORARILY_LOCKED":
        return {
          formError: "Too many wrong codes. Wait 15 minutes, then try again.",
        };
    }
    console.error("verifyTwoFactorLogin failed", error);
    return { formError: GENERIC_ERROR };
  }
  redirect("/");
}

export async function signUp(input: {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<AuthFormResult> {
  const { name, email, password, confirmPassword } = input;
  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof password !== "string" ||
    typeof confirmPassword !== "string" ||
    !name.trim() ||
    name.trim().length > NAME_MAX ||
    email.trim().length > EMAIL_MAX ||
    emailError(email) ||
    !passwordOk(password) ||
    confirmPasswordError(password, confirmPassword)
  ) {
    return { formError: GENERIC_ERROR };
  }

  try {
    await getAuth().api.signUpEmail({
      body: {
        name: name.trim(),
        email: normalizeEmail(email),
        password,
        // Where the verification link lands.
        callbackURL: "/verify-email",
      },
      headers: await headers(),
    });
  } catch (error) {
    if (errorCode(error) === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") {
      return { emailTaken: true };
    }
    console.error("signUp failed", error);
    return { formError: GENERIC_ERROR };
  }
  // Step 2: connect the database that holds their data.
  redirect("/connect");
}

export async function logOut() {
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/login");
}

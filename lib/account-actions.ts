"use server";

import { isAPIError } from "better-auth/api";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import {
  deleteConfirmationMatches,
  nameError,
  newEmailError,
  newPasswordError,
} from "@/lib/account-validation";
import { getAuth } from "@/lib/auth";
import { normalizeEmail, PASSWORD_MAX } from "@/lib/auth-validation";
import { decrypt } from "@/lib/crypto";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { forgetUserDbClient } from "@/lib/user-db/client";

export type AccountFormResult =
  | { ok: true }
  | {
      ok: false;
      /** Shown under the current-password field. */
      passwordError?: string;
      /** Shown under the new-email field. */
      emailError?: string;
      /** Shown above the submit button. */
      formError?: string;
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

export async function updateName(input: {
  name: string;
}): Promise<AccountFormResult> {
  const name = str(input?.name);
  if (nameError(name)) return { ok: false, formError: GENERIC_ERROR };
  if (!(await getCurrentUser())) return { ok: false, formError: SIGNED_OUT };

  try {
    await getAuth().api.updateUser({
      body: { name: name.trim() },
      headers: await headers(),
    });
  } catch (error) {
    console.error("updateName failed", errorCode(error) ?? error);
    return { ok: false, formError: GENERIC_ERROR };
  }
  // The sidebar shows the name; re-render it.
  refresh();
  return { ok: true };
}

/** Changes the password and signs out every other session. */
export async function changePassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<AccountFormResult> {
  const currentPassword = str(input?.currentPassword);
  const newPassword = str(input?.newPassword);
  if (!currentPassword || currentPassword.length > PASSWORD_MAX) {
    return { ok: false, passwordError: WRONG_PASSWORD };
  }
  if (newPasswordError(currentPassword, newPassword)) {
    return { ok: false, formError: GENERIC_ERROR };
  }
  if (!(await getCurrentUser())) return { ok: false, formError: SIGNED_OUT };

  try {
    await getAuth().api.changePassword({
      body: { currentPassword, newPassword, revokeOtherSessions: true },
      headers: await headers(),
    });
  } catch (error) {
    const code = errorCode(error);
    if (code === "INVALID_PASSWORD") {
      return { ok: false, passwordError: WRONG_PASSWORD };
    }
    console.error("changePassword failed", code ?? error);
    return { ok: false, formError: GENERIC_ERROR };
  }
  return { ok: true };
}

/**
 * Sends a link to `newEmail`; the email changes once it's opened (see
 * lib/auth.ts). Asks for the password first, so a session left open on a
 * shared computer can't move the account to someone else's address.
 */
export async function changeEmail(input: {
  newEmail: string;
  password: string;
}): Promise<AccountFormResult> {
  const newEmail = str(input?.newEmail);
  const password = str(input?.password);
  const user = await getCurrentUser();
  if (!user) return { ok: false, formError: SIGNED_OUT };
  const emailErr = newEmailError(newEmail, user.email);
  if (emailErr) return { ok: false, emailError: emailErr };
  if (!password || password.length > PASSWORD_MAX) {
    return { ok: false, passwordError: WRONG_PASSWORD };
  }

  const requestHeaders = await headers();
  try {
    await getAuth().api.verifyPassword({
      body: { password },
      headers: requestHeaders,
    });
  } catch (error) {
    const code = errorCode(error);
    if (code === "INVALID_PASSWORD") {
      return { ok: false, passwordError: WRONG_PASSWORD };
    }
    console.error("changeEmail failed", code ?? error);
    return { ok: false, formError: GENERIC_ERROR };
  }

  // Better Auth would quietly send nothing for a taken address. Say so
  // instead, as signup does (see isEmailRegistered in lib/auth-actions.ts).
  const taken = await prisma.user.findUnique({
    where: { email: normalizeEmail(newEmail) },
    select: { id: true },
  });
  if (taken) {
    return {
      ok: false,
      emailError: "Another account already uses that email.",
    };
  }

  try {
    await getAuth().api.changeEmail({
      body: {
        newEmail: normalizeEmail(newEmail),
        callbackURL: "/verify-email?change=1",
      },
      headers: requestHeaders,
    });
  } catch (error) {
    console.error("changeEmail failed", errorCode(error) ?? error);
    return { ok: false, formError: GENERIC_ERROR };
  }
  return { ok: true };
}

/** Sends the signed-in user a new verification link. */
export async function resendVerificationEmail(): Promise<AccountFormResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, formError: SIGNED_OUT };
  if (user.emailVerified) return { ok: true };
  try {
    await getAuth().api.sendVerificationEmail({
      body: { email: user.email, callbackURL: "/verify-email" },
      headers: await headers(),
    });
  } catch (error) {
    console.error("resendVerificationEmail failed", errorCode(error) ?? error);
    return { ok: false, formError: GENERIC_ERROR };
  }
  return { ok: true };
}

/**
 * Deletes the signed-in user from the app database: the user row, and through
 * its foreign keys (ON DELETE CASCADE) their sessions, login methods and
 * workspace row, which holds the encrypted connection string to their Neon
 * database. Nothing in that Neon database is touched: it belongs to the user.
 */
export async function deleteAccount(input: {
  confirmEmail: string;
  password: string;
}): Promise<AccountFormResult> {
  const confirmEmail = str(input?.confirmEmail);
  const password = str(input?.password);
  const user = await getCurrentUser();
  if (!user) return { ok: false, formError: SIGNED_OUT };
  if (!deleteConfirmationMatches(confirmEmail, user.email)) {
    return { ok: false, formError: "Type your account’s email to confirm." };
  }
  if (!password || password.length > PASSWORD_MAX) {
    return { ok: false, passwordError: WRONG_PASSWORD };
  }

  const workspace = await prisma.workspace.findUnique({
    where: { userId: user.id },
    select: { neonUrl: true },
  });

  try {
    // Checks the password, deletes the user, and clears the session cookie.
    await getAuth().api.deleteUser({
      body: { password },
      headers: await headers(),
    });
  } catch (error) {
    const code = errorCode(error);
    if (code === "INVALID_PASSWORD") {
      return { ok: false, passwordError: WRONG_PASSWORD };
    }
    console.error("deleteAccount failed", code ?? error);
    return { ok: false, formError: GENERIC_ERROR };
  }

  // Close this server's connection pool to their database, if it has one.
  if (workspace) forgetUserDbClient(decrypt(workspace.neonUrl));
  redirect("/login");
}

import "server-only";

import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins";
import { after } from "next/server";

import {
  changeEmailEmail,
  isChangeEmailToken,
  RESET_LINK_TTL_SECONDS,
  resetPasswordEmail,
  VERIFY_LINK_TTL_SECONDS,
  verifyEmailEmail,
} from "@/lib/auth-emails";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/auth-validation";
import { sendEmail } from "@/lib/email";
import { prisma } from "@/lib/prisma";

// Reads BETTER_AUTH_SECRET and BETTER_AUTH_URL from the environment.
function createAuth() {
  return betterAuth({
    database: prismaAdapter(prisma, { provider: "postgresql" }),
    // Better Auth's "account" model is AuthAccount in prisma/schema.prisma,
    // so it doesn't collide with the Plaid bank Account model.
    account: { modelName: "authAccount" },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: PASSWORD_MAX,
      // `url` is Better Auth's /api/auth/reset-password/:token, which checks
      // the token and redirects to the redirectTo page (/reset-password).
      sendResetPassword: async ({ user, url }) => {
        // Sent after the response, not awaited: Better Auth waits for this
        // callback, so a slow send would reveal that the email has an
        // account (unknown emails return right away).
        after(() =>
          sendEmail(
            resetPasswordEmail({ name: user.name, email: user.email, url }),
          ).catch((error) => console.error("sendResetPassword failed", error)),
        );
      },
      resetPasswordTokenExpiresIn: RESET_LINK_TTL_SECONDS,
      // A reset signs out every device, in case someone else was signed in.
      revokeSessionsOnPasswordReset: true,
    },
    // Verification is a nudge, not a gate: unverified users can still sign
    // in (requireEmailVerification is off), and Settings > Account shows the
    // status with a "Resend" button. The same callback sends change-email
    // links (user.changeEmail below), where `user.email` is the new address.
    emailVerification: {
      sendOnSignUp: true,
      expiresIn: VERIFY_LINK_TTL_SECONDS,
      sendVerificationEmail: async ({ user, url, token }) => {
        const email = isChangeEmailToken(token)
          ? changeEmailEmail({ name: user.name, newEmail: user.email, url })
          : verifyEmailEmail({ name: user.name, email: user.email, url });
        // After the response, like sendResetPassword: a send never slows
        // down or fails signup.
        after(() =>
          sendEmail(email).catch((error) =>
            console.error("sendVerificationEmail failed", error),
          ),
        );
      },
    },
    // Settings > Account. Deleting a user cascades to their sessions, login
    // methods and workspace row (prisma/schema.prisma); their own Neon
    // database is left alone.
    // Changing the email sends a link to the new address
    // (emailVerification above); the email changes, and counts as verified,
    // once it's opened. lib/account-actions.ts checks the password first.
    user: {
      changeEmail: { enabled: true },
      deleteUser: { enabled: true },
    },
    plugins: [
      // Authenticator app codes (TOTP) plus one-time backup codes, set up in
      // Settings > Account (lib/two-factor-actions.ts). No email or SMS
      // codes. Signing in with a password then sets a short-lived two-factor
      // cookie instead of a session, and /two-factor asks for the code.
      // "Trust this device" skips the code for 30 days (the default).
      twoFactor({ issuer: "guava" }),
      // Lets auth.api calls in Server Actions set cookies. Must stay last.
      nextCookies(),
    ],
  });
}

let instance: ReturnType<typeof createAuth> | undefined;

/**
 * The Better Auth instance. Created on first use rather than at import (the
 * Prisma adapter touches the client right away), so `next build` works
 * without DATABASE_URL, like lib/prisma.ts.
 */
export function getAuth() {
  return (instance ??= createAuth());
}

import type { Email } from "@/lib/email";

// The emails Better Auth sends (see lib/auth.ts).

/** How long a reset link works, in seconds. Better Auth's default. */
export const RESET_LINK_TTL_SECONDS = 60 * 60;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** How long a verification or change-email link works, in seconds. */
export const VERIFY_LINK_TTL_SECONDS = 24 * 60 * 60;

/** A plain email: greeting, intro, one link, outro. */
function linkEmail(parts: {
  to: string;
  name: string;
  subject: string;
  intro: string;
  url: string;
  linkText: string;
  outro: string;
}): Email {
  const hello = parts.name.trim() ? `Hi ${parts.name.trim()},` : "Hi,";
  return {
    to: parts.to,
    subject: parts.subject,
    text: [hello, "", parts.intro, "", parts.url, "", parts.outro].join("\n"),
    html: [
      `<p>${escapeHtml(hello)}</p>`,
      `<p>${escapeHtml(parts.intro)}</p>`,
      `<p><a href="${escapeHtml(parts.url)}">${escapeHtml(parts.linkText)}</a></p>`,
      `<p>${escapeHtml(parts.outro)}</p>`,
    ].join("\n"),
  };
}

export function resetPasswordEmail(user: {
  name: string;
  email: string;
  url: string;
}): Email {
  return linkEmail({
    to: user.email,
    name: user.name,
    subject: "Reset your guava password",
    intro:
      "Someone asked to reset the password for your guava account. Open this link to choose a new one. It works once, for the next hour.",
    url: user.url,
    linkText: "Reset your password",
    outro:
      "If you didn't ask for this, ignore this email. Your password won't change.",
  });
}

/** Sent after signup, and from Settings > Account ("Resend"). */
export function verifyEmailEmail(user: {
  name: string;
  email: string;
  url: string;
}): Email {
  return linkEmail({
    to: user.email,
    name: user.name,
    subject: "Verify your guava email",
    intro:
      "Confirm this is your email address, so you can reset your password if you ever forget it. The link works for 24 hours.",
    url: user.url,
    linkText: "Verify your email",
    outro: "If you didn't create a guava account, ignore this email.",
  });
}

/** Sent to the new address when someone changes their email. */
export function changeEmailEmail(user: {
  name: string;
  newEmail: string;
  url: string;
}): Email {
  return linkEmail({
    to: user.newEmail,
    name: user.name,
    subject: "Confirm your new guava email",
    intro:
      "Open this link to make this your guava login email. Until you do, your email stays the same. The link works for 24 hours.",
    url: user.url,
    linkText: "Confirm your new email",
    outro: "If you didn't ask for this, ignore this email.",
  });
}

/**
 * Whether a Better Auth verification link is for changing the email rather
 * than verifying it. The token is a JWT that Better Auth signed; this only
 * reads its payload (the signature is checked when the link is opened), and
 * a change-email token carries the new address as `updateTo`.
 */
export function isChangeEmailToken(token: string): boolean {
  try {
    const payload = token.split(".")[1];
    if (!payload) return false;
    const json = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return typeof json?.updateTo === "string";
  } catch {
    return false;
  }
}

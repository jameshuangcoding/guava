import type { Metadata } from "next";
import Link from "next/link";

import { AuthHeader } from "@/components/auth/auth-layout";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Verify email · guava" };

/**
 * Where emailed verification links land. Better Auth's /api/auth/verify-email
 * checks the token, marks the email verified (or, for a change-email link,
 * switches the account to the new address), then redirects here. On failure
 * it adds ?error=<code>. `change=1` marks a change-email link (see
 * lib/account-actions.ts).
 */
export default async function VerifyEmailPage({
  searchParams,
}: PageProps<"/verify-email">) {
  const { error, change } = await searchParams;
  const isChange = change === "1";

  let title: string;
  let subtitle: string;
  let action = { href: "/settings/account", label: "Go to settings" };
  if (error === "INVALID_USER") {
    title = "You’re signed in to another account";
    subtitle =
      "Log out, then open the link again, or open it in a private window.";
  } else if (error) {
    title = "This link doesn’t work";
    subtitle = isChange
      ? "It may have expired (links work for 24 hours) or been used already. Ask for a new one in Settings."
      : "It may have expired (links work for 24 hours). Send a new one from Settings.";
  } else if (isChange) {
    title = "Email updated";
    subtitle = "Use your new email to log in from now on.";
  } else {
    title = "Email verified";
    subtitle = "Thanks for confirming your email.";
    action = { href: "/", label: "Continue to guava" };
  }

  return (
    <div className="flex w-full max-w-[380px] flex-col gap-[18px]">
      <AuthHeader title={title} subtitle={subtitle} />
      <Button asChild size="lg" className="w-full">
        <Link href={action.href}>{action.label}</Link>
      </Button>
    </div>
  );
}

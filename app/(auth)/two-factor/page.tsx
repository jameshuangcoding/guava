import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { TwoFactorForm } from "@/components/auth/two-factor-form";
import { getAuth } from "@/lib/auth";
import { getCurrentUser } from "@/lib/current-user";

export const metadata: Metadata = {
  title: "Two-factor authentication · guava",
};

/**
 * Where `logIn` sends 2FA users after a correct password. Without the
 * two-factor cookie it sets (expired, or opened directly), start over.
 */
export default async function TwoFactorPage() {
  if (await getCurrentUser()) redirect("/");

  // Better Auth's cookie name, with its prefix (`__Secure-` over https).
  const { name } = (await getAuth().$context).createAuthCookie("two_factor");
  if (!(await cookies()).has(name)) redirect("/login");

  return <TwoFactorForm />;
}

// Applies pending app database migrations during a Vercel production build.
// Runs from `pnpm build`, after `next build` succeeds:
//
//   - Production (VERCEL_ENV=production): runs `prisma migrate deploy`. If it
//     fails, the build fails and the current deployment stays live.
//   - Previews, local and CI builds: skips, so they never touch production.
//
// Migrations must be additive (expand, then contract): the current deployment
// keeps serving traffic against the migrated schema until the new one goes
// live. Set SKIP_DEPLOY_MIGRATIONS=1 to skip in an emergency.
//
// Workspace (user) databases are migrated separately, at runtime.

import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

/**
 * Decides what a build should do with the app database.
 * @param {Record<string, string | undefined>} env
 * @returns {{ run: false, reason: string } | { run: true, url: string }}
 */
export function migrationPlan(env) {
  if (env.VERCEL_ENV !== "production") {
    return {
      run: false,
      reason: `not a production deploy (VERCEL_ENV=${env.VERCEL_ENV ?? "unset"})`,
    };
  }
  if (env.SKIP_DEPLOY_MIGRATIONS === "1") {
    return { run: false, reason: "SKIP_DEPLOY_MIGRATIONS=1" };
  }
  const url = env.DIRECT_URL || directUrlFrom(env.DATABASE_URL);
  if (!url) {
    throw new Error(
      "Production build needs DIRECT_URL (or a Neon DATABASE_URL) to run migrations.",
    );
  }
  return { run: true, url };
}

/**
 * Neon's direct (non-pooled) host is the pooled host without "-pooler".
 * Prisma Migrate needs a direct connection, not the pooler.
 * @param {string | undefined} pooled
 */
export function directUrlFrom(pooled) {
  if (!pooled) return undefined;
  try {
    const url = new URL(pooled);
    if (!url.hostname.includes("-pooler.")) return undefined;
    url.hostname = url.hostname.replace("-pooler.", ".");
    url.searchParams.delete("channel_binding");
    return url.toString();
  } catch {
    return undefined;
  }
}

function main() {
  const plan = migrationPlan(process.env);
  if (!plan.run) {
    console.log(`[migrate-on-deploy] Skipping migrations: ${plan.reason}.`);
    return;
  }
  console.log("[migrate-on-deploy] Applying app database migrations…");
  execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
    stdio: "inherit",
    env: { ...process.env, DIRECT_URL: plan.url },
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    main();
  } catch (error) {
    console.error(
      "[migrate-on-deploy] Migrations failed, so this deploy stops here.",
    );
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

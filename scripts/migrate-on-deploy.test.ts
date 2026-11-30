import { describe, expect, it } from "vitest";

import { directUrlFrom, migrationPlan } from "./migrate-on-deploy.mjs";

const POOLED =
  "postgresql://u:p@ep-x-123-pooler.c-9.us-east-2.aws.neon.tech/neondb?channel_binding=require&sslmode=require";
const DIRECT =
  "postgresql://u:p@ep-x-123.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require";

describe("migrationPlan", () => {
  it("skips previews, local and CI builds", () => {
    for (const VERCEL_ENV of ["preview", "development", undefined]) {
      expect(migrationPlan({ VERCEL_ENV, DIRECT_URL: DIRECT })).toMatchObject({
        run: false,
      });
    }
  });

  it("runs on production with DIRECT_URL", () => {
    expect(
      migrationPlan({
        VERCEL_ENV: "production",
        DIRECT_URL: DIRECT,
        DATABASE_URL: POOLED,
      }),
    ).toEqual({ run: true, url: DIRECT });
  });

  it("falls back to the direct form of a Neon DATABASE_URL", () => {
    expect(
      migrationPlan({ VERCEL_ENV: "production", DATABASE_URL: POOLED }),
    ).toEqual({ run: true, url: DIRECT });
  });

  it("can be skipped in an emergency", () => {
    expect(
      migrationPlan({
        VERCEL_ENV: "production",
        DIRECT_URL: DIRECT,
        SKIP_DEPLOY_MIGRATIONS: "1",
      }),
    ).toMatchObject({ run: false });
  });

  it("fails a production build with no usable URL", () => {
    expect(() => migrationPlan({ VERCEL_ENV: "production" })).toThrow(
      /DIRECT_URL/,
    );
    expect(() =>
      migrationPlan({
        VERCEL_ENV: "production",
        DATABASE_URL: "postgresql://u:p@db.example.com/app",
      }),
    ).toThrow(/DIRECT_URL/);
  });
});

describe("directUrlFrom", () => {
  it("ignores missing or non-Neon URLs", () => {
    expect(directUrlFrom(undefined)).toBeUndefined();
    expect(directUrlFrom("not a url")).toBeUndefined();
    expect(directUrlFrom("postgresql://u:p@localhost:5432/db")).toBeUndefined();
  });
});

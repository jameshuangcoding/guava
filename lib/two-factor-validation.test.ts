import { describe, expect, it } from "vitest";

import {
  backupCodeError,
  normalizeBackupCode,
  normalizeTotpCode,
  totpCodeError,
  totpSecretFromUri,
} from "./two-factor-validation";

describe("totpCodeError", () => {
  it("accepts six digits", () => {
    expect(totpCodeError("012345")).toBe("");
  });

  it("ignores the spaces and dashes apps show", () => {
    expect(normalizeTotpCode(" 123 456 ")).toBe("123456");
    expect(totpCodeError("123-456")).toBe("");
  });

  it("rejects anything else", () => {
    for (const code of ["", "12345", "1234567", "12345a"]) {
      expect(totpCodeError(code)).toBe("Enter the 6-digit code from your app.");
    }
  });
});

describe("backupCodeError", () => {
  it("accepts a code in Better Auth's format", () => {
    expect(backupCodeError("AbC12-dE34f")).toBe("");
  });

  it("puts the dash back and drops spaces, keeping case", () => {
    expect(normalizeBackupCode(" AbC12dE34f ")).toBe("AbC12-dE34f");
    expect(normalizeBackupCode("AbC12 - dE34f")).toBe("AbC12-dE34f");
    expect(backupCodeError("abc12de34f")).toBe("");
  });

  it("rejects anything else", () => {
    for (const code of ["", "abc12-de34", "abc12-de34f5", "abc!2-de34f"]) {
      expect(backupCodeError(code)).toMatch(/backup codes/);
    }
  });
});

describe("totpSecretFromUri", () => {
  it("returns the secret in groups of four", () => {
    expect(
      totpSecretFromUri(
        "otpauth://totp/guava:a%40example.com?secret=JBSWY3DPEHPK3PXPAB&issuer=guava&digits=6&period=30",
      ),
    ).toBe("JBSW Y3DP EHPK 3PXP AB");
  });

  it("returns an empty string for a bad URI", () => {
    expect(totpSecretFromUri("not a uri")).toBe("");
    expect(totpSecretFromUri("otpauth://totp/guava:a?issuer=guava")).toBe("");
  });
});

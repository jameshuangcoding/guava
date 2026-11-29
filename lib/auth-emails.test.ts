import { describe, expect, it } from "vitest";

import {
  changeEmailEmail,
  isChangeEmailToken,
  resetPasswordEmail,
  verifyEmailEmail,
} from "./auth-emails";

describe("resetPasswordEmail", () => {
  const url = "https://guava.example/api/auth/reset-password/abc?x=1&y=2";

  it("addresses the user and includes the link", () => {
    const email = resetPasswordEmail({
      name: "Buzz",
      email: "buzz@example.com",
      url,
    });
    expect(email.to).toBe("buzz@example.com");
    expect(email.subject).toBe("Reset your guava password");
    expect(email.text).toContain("Hi Buzz,");
    expect(email.text).toContain(url);
    expect(email.html).toContain(
      'href="https://guava.example/api/auth/reset-password/abc?x=1&amp;y=2"',
    );
  });

  it("escapes the name in the HTML", () => {
    const email = resetPasswordEmail({
      name: "<b>Buzz</b>",
      email: "buzz@example.com",
      url,
    });
    expect(email.html).toContain("Hi &lt;b&gt;Buzz&lt;/b&gt;,");
    expect(email.html).not.toContain("<b>");
  });
});

describe("verifyEmailEmail", () => {
  it("goes to the account's address with the link", () => {
    const email = verifyEmailEmail({
      name: "Buzz",
      email: "buzz@example.com",
      url: "https://guava.example/api/auth/verify-email?token=t",
    });
    expect(email.to).toBe("buzz@example.com");
    expect(email.subject).toBe("Verify your guava email");
    expect(email.text).toContain(
      "https://guava.example/api/auth/verify-email?token=t",
    );
  });
});

describe("changeEmailEmail", () => {
  it("goes to the new address", () => {
    const email = changeEmailEmail({
      name: "Buzz",
      newEmail: "mango@example.com",
      url: "https://guava.example/api/auth/verify-email?token=t",
    });
    expect(email.to).toBe("mango@example.com");
    expect(email.subject).toBe("Confirm your new guava email");
  });
});

describe("isChangeEmailToken", () => {
  const jwt = (payload: object) =>
    [
      Buffer.from('{"alg":"HS256"}').toString("base64url"),
      Buffer.from(JSON.stringify(payload)).toString("base64url"),
      "signature",
    ].join(".");

  it("spots a change-email token by its updateTo", () => {
    expect(
      isChangeEmailToken(
        jwt({ email: "buzz@example.com", updateTo: "mango@example.com" }),
      ),
    ).toBe(true);
  });

  it("treats a plain verification token as not one", () => {
    expect(isChangeEmailToken(jwt({ email: "buzz@example.com" }))).toBe(false);
  });

  it("doesn't throw on garbage", () => {
    expect(isChangeEmailToken("not-a-jwt")).toBe(false);
    expect(isChangeEmailToken("a.%%%.c")).toBe(false);
  });
});

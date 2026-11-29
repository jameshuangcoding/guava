"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";

import { Field } from "@/components/guava/field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { verifyTwoFactorLogin } from "@/lib/auth-actions";
import { backupCodeError, totpCodeError } from "@/lib/two-factor-validation";

import { AuthHeader, authLinkClass, FormError } from "./auth-layout";

/** The second login step: a code from the authenticator app, or a backup code. */
export function TwoFactorForm() {
  const [method, setMethod] = useState<"totp" | "backup">("totp");
  const [code, setCode] = useState("");
  const [trustDevice, setTrustDevice] = useState(false);
  const [tried, setTried] = useState(false);
  const [codeError, setCodeError] = useState("");
  const [formError, setFormError] = useState("");
  const [expired, setExpired] = useState(false);
  const [isPending, startTransition] = useTransition();

  const backup = method === "backup";
  const liveErr = backup ? backupCodeError(code) : totpCodeError(code);
  const showCodeErr = codeError || (tried ? liveErr : "");

  function switchMethod() {
    setMethod(backup ? "totp" : "backup");
    setCode("");
    setTried(false);
    setCodeError("");
    setFormError("");
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    setCodeError("");
    setFormError("");
    if (liveErr) return;
    startTransition(async () => {
      // Redirects to the dashboard on success.
      const result = await verifyTwoFactorLogin({ code, method, trustDevice });
      if (result.codeError) setCodeError(result.codeError);
      if (result.formError) setFormError(result.formError);
      if (result.expired) setExpired(true);
    });
  }

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="flex w-full max-w-[380px] flex-col gap-[18px]"
    >
      <AuthHeader
        title="Two-factor authentication"
        subtitle={
          backup
            ? "Enter one of the backup codes you saved when you turned on two-factor authentication. Each code works once."
            : "Open your authenticator app and enter the 6-digit code for guava."
        }
      />

      <Field
        label={backup ? "Backup code" : "Authentication code"}
        htmlFor="two-factor-code"
        error={showCodeErr || undefined}
      >
        <Input
          // A new input per method, so autofill and focus start fresh.
          key={method}
          id="two-factor-code"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setCodeError("");
            setFormError("");
          }}
          placeholder={backup ? "abcde-12345" : "123456"}
          autoComplete={backup ? "off" : "one-time-code"}
          inputMode={backup ? "text" : "numeric"}
          maxLength={backup ? 16 : 10}
          spellCheck={false}
          autoFocus
          aria-invalid={!!showCodeErr || undefined}
          className="h-10 px-3 font-mono tracking-[0.08em] shadow-card"
        />
      </Field>

      <div className="flex items-center gap-2.5">
        <Checkbox
          id="two-factor-trust"
          checked={trustDevice}
          onCheckedChange={(v) => setTrustDevice(v === true)}
        />
        <Label
          htmlFor="two-factor-trust"
          className="text-[13px] font-normal text-ink-2"
        >
          Trust this device for 30 days
        </Label>
      </div>

      {formError && <FormError>{formError}</FormError>}

      {expired ? (
        <Button asChild size="lg" className="w-full">
          <Link href="/login">Log in again</Link>
        </Button>
      ) : (
        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
          {isPending && <Loader2 className="animate-spin" />}
          Verify
        </Button>
      )}

      <div className="flex flex-col items-center gap-2 text-[13px] text-ink-3">
        <button type="button" onClick={switchMethod} className={authLinkClass}>
          {backup
            ? "Use your authenticator app instead"
            : "Use a backup code instead"}
        </button>
        <Link href="/login" className={authLinkClass}>
          Back to log in
        </Link>
      </div>
    </form>
  );
}

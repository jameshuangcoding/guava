"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { Loader2 } from "lucide-react";

import { FormError } from "@/components/auth/auth-layout";
import { PasswordInput } from "@/components/auth/password-input";
import { Field } from "@/components/guava/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  confirmTwoFactorSetup,
  disableTwoFactor,
  regenerateBackupCodes,
  startTwoFactorSetup,
  type TwoFactorSetup,
} from "@/lib/two-factor-actions";
import { totpCodeError } from "@/lib/two-factor-validation";
import { cn } from "@/lib/utils";

import { GENERIC_ERROR, ROW, RowHeading, Success } from "./account-row";

type PasswordResult =
  { ok: true } | { ok: false; passwordError?: string; formError?: string };

function StatusBadge({ on }: { on: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center rounded-full border px-2 text-[11px] font-medium",
        on ? "border-primary/30 text-primary-text" : "border-border text-ink-3",
      )}
    >
      {on ? "On" : "Off"}
    </span>
  );
}

/** Password field, submit and Cancel: the first step of every change here. */
function PasswordStep({
  id,
  hint,
  submitLabel,
  submitVariant = "default",
  onSubmit,
  onCancel,
}: {
  id: string;
  hint?: string;
  submitLabel: string;
  submitVariant?: "default" | "danger";
  /** Runs the action; the step shows its errors unless it succeeded. */
  onSubmit: (password: string) => Promise<PasswordResult>;
  onCancel: () => void;
}) {
  const [password, setPassword] = useState("");
  const [tried, setTried] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [formError, setFormError] = useState("");
  const [isPending, startTransition] = useTransition();

  const showPasswordErr =
    passwordError || (tried && !password ? "Enter your password." : "");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    setPasswordError("");
    setFormError("");
    if (!password) return;
    startTransition(async () => {
      try {
        const result = await onSubmit(password);
        if (result.ok) return;
        if (result.passwordError) setPasswordError(result.passwordError);
        else setFormError(result.formError ?? GENERIC_ERROR);
      } catch {
        setFormError(GENERIC_ERROR);
      }
    });
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <Field
        label="Password"
        htmlFor={id}
        hint={hint}
        error={showPasswordErr || undefined}
      >
        <PasswordInput
          id={id}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setPasswordError("");
          }}
          autoComplete="current-password"
          autoFocus
          aria-invalid={!!showPasswordErr || undefined}
        />
      </Field>
      {formError && <FormError>{formError}</FormError>}
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          size="lg"
          variant={submitVariant}
          disabled={isPending}
        >
          {isPending && <Loader2 className="animate-spin" />}
          {submitLabel}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="lg"
          disabled={isPending}
          onClick={onCancel}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => {
        navigator.clipboard.writeText(text).then(
          () => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          },
          () => {},
        );
      }}
    >
      {copied ? "Copied" : label}
    </Button>
  );
}

/** Step 2 of setup: scan the QR code (or type the key), then enter a code. */
function ScanStep({
  setup,
  onDone,
  onCancel,
}: {
  setup: TwoFactorSetup;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [code, setCode] = useState("");
  const [tried, setTried] = useState(false);
  const [codeError, setCodeError] = useState("");
  const [formError, setFormError] = useState("");
  const [isPending, startTransition] = useTransition();

  const liveErr = totpCodeError(code);
  const showCodeErr = codeError || (tried ? liveErr : "");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    setCodeError("");
    setFormError("");
    if (liveErr) return;
    startTransition(async () => {
      try {
        const result = await confirmTwoFactorSetup({ code });
        if (result.ok) onDone();
        else if (result.codeError) setCodeError(result.codeError);
        else setFormError(result.formError ?? GENERIC_ERROR);
      } catch {
        setFormError(GENERIC_ERROR);
      }
    });
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start gap-5">
        {/* Dark on white whatever the theme, so every app can read it. */}
        <div className="rounded-lg border border-border bg-white p-3">
          <Image
            src={`data:image/svg+xml;utf8,${encodeURIComponent(setup.qrSvg)}`}
            alt="QR code for your authenticator app"
            width={152}
            height={152}
            unoptimized
          />
        </div>
        <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-2 text-[13px] text-ink-2">
          <p>
            Scan this QR code with an authenticator app, like 1Password, Google
            Authenticator or Authy.
          </p>
          <p className="text-ink-3">Can’t scan it? Enter this key instead:</p>
          <div className="flex flex-wrap items-center gap-2">
            <code
              data-testid="two-factor-secret"
              className="rounded-md bg-muted px-2 py-1 font-mono text-[13px] tracking-[0.04em] break-all text-foreground"
            >
              {setup.secret}
            </code>
            <CopyButton text={setup.secret.replace(/ /g, "")} label="Copy" />
          </div>
        </div>
      </div>
      <Field
        label="6-digit code from the app"
        htmlFor="two-factor-setup-code"
        error={showCodeErr || undefined}
      >
        <Input
          id="two-factor-setup-code"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setCodeError("");
          }}
          placeholder="123456"
          autoComplete="one-time-code"
          inputMode="numeric"
          maxLength={10}
          aria-invalid={!!showCodeErr || undefined}
          className="h-10 max-w-[200px] px-3 font-mono tracking-[0.08em] shadow-card"
        />
      </Field>
      {formError && <FormError>{formError}</FormError>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" disabled={isPending}>
          {isPending && <Loader2 className="animate-spin" />}
          Turn on
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="lg"
          disabled={isPending}
          onClick={onCancel}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** The backup codes, shown once after setup or regenerating them. */
function BackupCodes({
  codes,
  onDone,
}: {
  codes: string[];
  onDone: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <div>
        <div className="font-medium">Save your backup codes</div>
        <p className="mt-0.5 text-[13px] text-ink-3">
          If you lose your phone, each code logs you in once. Keep them
          somewhere safe, like a password manager. You won’t see them again.
        </p>
      </div>
      <ul
        aria-label="Backup codes"
        className="grid grid-cols-2 gap-x-6 gap-y-1.5 font-mono text-[13px] tracking-[0.04em] sm:grid-cols-[repeat(2,max-content)]"
      >
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <CopyButton text={codes.join("\n")} label="Copy codes" />
        <Button type="button" size="sm" onClick={onDone}>
          I’ve saved them
        </Button>
      </div>
    </div>
  );
}

type Step =
  | { kind: "idle" }
  | { kind: "setup-password" }
  | { kind: "setup-scan"; setup: TwoFactorSetup }
  | { kind: "disable" }
  | { kind: "regenerate" }
  | { kind: "codes"; codes: string[] };

/**
 * Off: "Set up" asks for the password, shows a QR code, and turns 2FA on once
 * a code from the app matches, then shows the backup codes. On: turn it off
 * or replace the backup codes, both behind the password.
 */
export function TwoFactorRow({ enabled }: { enabled: boolean }) {
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const [notice, setNotice] = useState("");
  const idle = step.kind === "idle";
  const cancel = () => setStep({ kind: "idle" });

  return (
    <div className={ROW}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <RowHeading
            title={
              <span className="flex items-center gap-2">
                Two-factor authentication <StatusBadge on={enabled} />
              </span>
            }
            description={
              enabled
                ? "Logging in asks for a code from your authenticator app."
                : "Ask for a code from an authenticator app when you log in."
            }
          />
        </div>
        {idle && !enabled && (
          <Button
            variant="outline"
            onClick={() => {
              setNotice("");
              setStep({ kind: "setup-password" });
            }}
          >
            Set up
          </Button>
        )}
        {idle && enabled && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setNotice("");
                setStep({ kind: "regenerate" });
              }}
            >
              Regenerate backup codes
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setNotice("");
                setStep({ kind: "disable" });
              }}
            >
              Disable
            </Button>
          </div>
        )}
      </div>

      {notice && <Success>{notice}</Success>}

      {step.kind === "setup-password" && (
        <PasswordStep
          id="two-factor-setup-password"
          hint="Enter your password to start."
          submitLabel="Continue"
          onSubmit={async (password) => {
            const result = await startTwoFactorSetup({ password });
            if (result.ok) setStep({ kind: "setup-scan", setup: result });
            return result;
          }}
          onCancel={cancel}
        />
      )}
      {step.kind === "setup-scan" && (
        <ScanStep
          setup={step.setup}
          onDone={() =>
            setStep({ kind: "codes", codes: step.setup.backupCodes })
          }
          onCancel={cancel}
        />
      )}
      {step.kind === "disable" && (
        <PasswordStep
          id="two-factor-disable-password"
          hint="Logging in will only ask for your password. Your backup codes stop working."
          submitLabel="Disable two-factor"
          submitVariant="danger"
          onSubmit={async (password) => {
            const result = await disableTwoFactor({ password });
            if (result.ok) {
              setStep({ kind: "idle" });
              setNotice("Two-factor authentication is off.");
            }
            return result;
          }}
          onCancel={cancel}
        />
      )}
      {step.kind === "regenerate" && (
        <PasswordStep
          id="two-factor-regenerate-password"
          hint="Your current backup codes stop working."
          submitLabel="Regenerate codes"
          onSubmit={async (password) => {
            const result = await regenerateBackupCodes({ password });
            if (result.ok)
              setStep({ kind: "codes", codes: result.backupCodes });
            return result;
          }}
          onCancel={cancel}
        />
      )}
      {step.kind === "codes" && (
        <BackupCodes codes={step.codes} onDone={cancel} />
      )}
    </div>
  );
}

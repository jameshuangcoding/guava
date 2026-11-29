"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";

import { FormError } from "@/components/auth/auth-layout";
import { PasswordInput } from "@/components/auth/password-input";
import { ConfirmDeleteDialog } from "@/components/guava/confirm-delete-dialog";
import { Field } from "@/components/guava/field";
import { Card } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  changeEmail,
  changePassword,
  deleteAccount,
  resendVerificationEmail,
  updateName,
} from "@/lib/account-actions";
import {
  deleteConfirmationMatches,
  nameError,
  newEmailError,
  newPasswordError,
} from "@/lib/account-validation";
import { EMAIL_MAX, NAME_MAX } from "@/lib/auth-validation";
import { cn } from "@/lib/utils";

const ROW = "flex flex-col gap-4 px-5 py-4";
const GENERIC_ERROR = "Something went wrong. Try again in a moment.";

function RowHeading({
  title,
  description,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
}) {
  return (
    <div>
      <div className="font-medium">{title}</div>
      {description && (
        <div className="mt-0.5 text-[13px] text-ink-3">{description}</div>
      )}
    </div>
  );
}

function Success({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="text-[13px] text-primary-text">
      {children}
    </p>
  );
}

function NameForm({ initialName }: { initialName: string }) {
  const [name, setName] = useState(initialName);
  const [saved, setSaved] = useState(initialName);
  const [tried, setTried] = useState(false);
  const [formError, setFormError] = useState("");
  const [done, setDone] = useState(false);
  const [isPending, startTransition] = useTransition();

  const err = nameError(name);
  const unchanged = name.trim() === saved.trim();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    setFormError("");
    setDone(false);
    if (err || unchanged) return;
    startTransition(async () => {
      try {
        const result = await updateName({ name });
        if (result.ok) {
          setSaved(name.trim());
          setName(name.trim());
          setTried(false);
          setDone(true);
        } else {
          setFormError(result.formError ?? GENERIC_ERROR);
        }
      } catch {
        setFormError(GENERIC_ERROR);
      }
    });
  }

  return (
    <form noValidate onSubmit={onSubmit} className={ROW}>
      <Field
        label="Display name"
        htmlFor="account-name"
        error={tried && err ? err : undefined}
      >
        <div className="flex flex-wrap gap-2">
          <Input
            id="account-name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setDone(false);
            }}
            autoComplete="name"
            maxLength={NAME_MAX}
            aria-invalid={(tried && !!err) || undefined}
            className="h-10 min-w-0 flex-1 px-3 shadow-card"
          />
          <Button type="submit" size="lg" disabled={isPending || unchanged}>
            {isPending && <Loader2 className="animate-spin" />}
            Save
          </Button>
        </div>
      </Field>
      {formError && <FormError>{formError}</FormError>}
      {done && <Success>Name saved.</Success>}
    </form>
  );
}

function VerifiedBadge({ verified }: { verified: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center rounded-full border px-2 text-[11px] font-medium",
        verified
          ? "border-primary/30 text-primary-text"
          : "border-warning/40 text-warning",
      )}
    >
      {verified ? "Verified" : "Not verified"}
    </span>
  );
}

function ResendVerification() {
  const [state, setState] = useState<"idle" | "sent" | "error">("idle");
  const [isPending, startTransition] = useTransition();

  function onClick() {
    setState("idle");
    startTransition(async () => {
      try {
        const result = await resendVerificationEmail();
        setState(result.ok ? "sent" : "error");
      } catch {
        setState("error");
      }
    });
  }

  if (state === "sent") {
    return <Success>Verification email sent. Check your inbox.</Success>;
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={onClick}
        disabled={isPending}
      >
        {isPending && <Loader2 className="animate-spin" />}
        Resend verification email
      </Button>
      {state === "error" && (
        <span role="alert" className="text-[13px] text-danger">
          {GENERIC_ERROR}
        </span>
      )}
    </div>
  );
}

function EmailForm({
  email,
  emailVerified,
}: {
  email: string;
  emailVerified: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tried, setTried] = useState(false);
  const [emailErr, setEmailErr] = useState("");
  const [passwordErr, setPasswordErr] = useState("");
  const [formError, setFormError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [isPending, startTransition] = useTransition();

  const liveEmailErr = newEmailError(newEmail, email);
  const showEmailErr = emailErr || (tried ? liveEmailErr : "");
  const showPasswordErr =
    passwordErr || (tried && !password ? "Enter your password." : "");

  function reset() {
    setNewEmail("");
    setPassword("");
    setTried(false);
    setEmailErr("");
    setPasswordErr("");
    setFormError("");
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    setEmailErr("");
    setPasswordErr("");
    setFormError("");
    if (liveEmailErr || !password) return;
    startTransition(async () => {
      try {
        const result = await changeEmail({ newEmail, password });
        if (result.ok) {
          setSentTo(newEmail.trim());
          setOpen(false);
          reset();
        } else if (result.emailError || result.passwordError) {
          setEmailErr(result.emailError ?? "");
          setPasswordErr(result.passwordError ?? "");
        } else {
          setFormError(result.formError ?? GENERIC_ERROR);
        }
      } catch {
        setFormError(GENERIC_ERROR);
      }
    });
  }

  return (
    <div className={ROW}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <RowHeading title="Email" />
          <div className="mt-0.5 flex flex-wrap items-center gap-2">
            <span className="truncate text-[13px] text-ink-2">{email}</span>
            <VerifiedBadge verified={emailVerified} />
          </div>
        </div>
        {!open && (
          <Button
            variant="outline"
            onClick={() => {
              setOpen(true);
              setSentTo("");
            }}
          >
            Change email
          </Button>
        )}
      </div>
      {!emailVerified && !open && <ResendVerification />}
      {sentTo && (
        <Success>
          Check {sentTo} for a link to confirm it. Your email stays {email}{" "}
          until you open it.
        </Success>
      )}
      {open && (
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
          <Field
            label="New email"
            htmlFor="account-new-email"
            hint="We’ll send a link there. Your email changes once you open it."
            error={showEmailErr || undefined}
          >
            <Input
              id="account-new-email"
              type="email"
              value={newEmail}
              onChange={(e) => {
                setNewEmail(e.target.value);
                setEmailErr("");
              }}
              autoComplete="email"
              maxLength={EMAIL_MAX}
              spellCheck={false}
              aria-invalid={!!showEmailErr || undefined}
              className="h-10 px-3 shadow-card"
            />
          </Field>
          <Field
            label="Password"
            htmlFor="account-email-password"
            error={showPasswordErr || undefined}
          >
            <PasswordInput
              id="account-email-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setPasswordErr("");
              }}
              autoComplete="current-password"
              aria-invalid={!!showPasswordErr || undefined}
            />
          </Field>
          {formError && <FormError>{formError}</FormError>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="lg" disabled={isPending}>
              {isPending && <Loader2 className="animate-spin" />}
              Send confirmation link
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="lg"
              disabled={isPending}
              onClick={() => {
                setOpen(false);
                reset();
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

function PasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [tried, setTried] = useState(false);
  const [currentError, setCurrentError] = useState("");
  const [formError, setFormError] = useState("");
  const [done, setDone] = useState(false);
  const [isPending, startTransition] = useTransition();

  const currentEmpty = !currentPassword;
  const newErr = newPasswordError(currentPassword, newPassword);
  const showCurrentErr =
    currentError ||
    (tried && currentEmpty ? "Enter your current password." : "");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    setCurrentError("");
    setFormError("");
    setDone(false);
    if (currentEmpty || newErr) return;
    startTransition(async () => {
      try {
        const result = await changePassword({ currentPassword, newPassword });
        if (result.ok) {
          setCurrentPassword("");
          setNewPassword("");
          setTried(false);
          setDone(true);
        } else if (result.passwordError) {
          setCurrentError(result.passwordError);
        } else {
          setFormError(result.formError ?? GENERIC_ERROR);
        }
      } catch {
        setFormError(GENERIC_ERROR);
      }
    });
  }

  return (
    <form noValidate onSubmit={onSubmit} className={ROW}>
      <RowHeading
        title="Password"
        description="Changing it signs you out everywhere else."
      />
      <Field
        label="Current password"
        htmlFor="account-current-password"
        error={showCurrentErr || undefined}
      >
        <PasswordInput
          id="account-current-password"
          value={currentPassword}
          onChange={(e) => {
            setCurrentPassword(e.target.value);
            setCurrentError("");
          }}
          autoComplete="current-password"
          aria-invalid={!!showCurrentErr || undefined}
        />
      </Field>
      <Field
        label="New password"
        htmlFor="account-new-password"
        hint="8+ characters with a letter and a number."
        error={tried && newErr ? newErr : undefined}
      >
        <PasswordInput
          id="account-new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          autoComplete="new-password"
          revealLabel="new password"
          aria-invalid={(tried && !!newErr) || undefined}
        />
      </Field>
      {formError && <FormError>{formError}</FormError>}
      {done && (
        <Success>Password changed. Other devices were signed out.</Success>
      )}
      <div>
        <Button type="submit" size="lg" disabled={isPending}>
          {isPending && <Loader2 className="animate-spin" />}
          Change password
        </Button>
      </div>
    </form>
  );
}

function DeleteAccount({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [formError, setFormError] = useState("");
  const [isPending, startTransition] = useTransition();

  const matches = deleteConfirmationMatches(confirmEmail, email);

  function onOpenChange(next: boolean) {
    if (isPending) return;
    setOpen(next);
    if (!next) {
      setConfirmEmail("");
      setPassword("");
      setPasswordError("");
      setFormError("");
    }
  }

  function onConfirm() {
    if (!matches || !password) return;
    setPasswordError("");
    setFormError("");
    startTransition(async () => {
      try {
        // Redirects to /login on success.
        const result = await deleteAccount({ confirmEmail, password });
        if (result.ok) return;
        if (result.passwordError) setPasswordError(result.passwordError);
        else setFormError(result.formError ?? GENERIC_ERROR);
      } catch {
        setFormError(GENERIC_ERROR);
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-3 px-5 py-4">
      <div className="min-w-0 flex-1">
        <RowHeading
          title="Delete account"
          description="Removes your guava login. Your Neon database and its data stay yours."
        />
      </div>
      <Button variant="danger" onClick={() => setOpen(true)}>
        Delete account
      </Button>
      <ConfirmDeleteDialog
        open={open}
        onOpenChange={onOpenChange}
        title="Delete your account?"
        description={
          <>
            This deletes your guava login and the saved connection to your Neon
            database, and signs you out everywhere. It can’t be undone.
            <br />
            <br />
            guava won’t delete anything in your Neon database. Your expenses,
            categories and bank connections stay there, and you can delete that
            database yourself in Neon.
          </>
        }
        confirmLabel={
          <>
            {isPending && <Loader2 className="animate-spin" />}
            Delete account
          </>
        }
        confirmDisabled={!matches || !password || isPending}
        onConfirm={onConfirm}
      >
        <div className="flex flex-col gap-3">
          <Field
            label={
              <>
                Type <span className="font-semibold">{email}</span> to confirm
              </>
            }
            htmlFor="delete-confirm-email"
          >
            <Input
              id="delete-confirm-email"
              type="email"
              value={confirmEmail}
              onChange={(e) => setConfirmEmail(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              className="h-10 px-3 shadow-card"
            />
          </Field>
          <Field
            label="Password"
            htmlFor="delete-password"
            error={passwordError || undefined}
          >
            <PasswordInput
              id="delete-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setPasswordError("");
              }}
              autoComplete="current-password"
              aria-invalid={!!passwordError || undefined}
            />
          </Field>
          {formError && <FormError>{formError}</FormError>}
        </div>
      </ConfirmDeleteDialog>
    </div>
  );
}

/** Display name, email, password and deleting the account. */
export function AccountCard({
  name,
  email,
  emailVerified,
}: {
  name: string;
  email: string;
  emailVerified: boolean;
}) {
  return (
    <Card className="divide-y divide-muted">
      <NameForm initialName={name} />
      <EmailForm email={email} emailVerified={emailVerified} />
      <PasswordForm />
      <DeleteAccount email={email} />
    </Card>
  );
}

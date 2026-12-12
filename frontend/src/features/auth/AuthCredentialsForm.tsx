import type { FormEvent, ReactNode } from "react";
import type { AuthValidationErrors } from "./auth.validation";

interface AuthCredentialsFormProps {
  idPrefix: string;
  title: string;
  submitLabel: string;
  email: string;
  password: string;
  passwordAutoComplete: "current-password" | "new-password";
  fieldErrors: AuthValidationErrors;
  submitError: string | null;
  statusMessage?: string | null;
  isSubmitting: boolean;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  footer: ReactNode;
}

export function AuthCredentialsForm({
  idPrefix,
  title,
  submitLabel,
  email,
  password,
  passwordAutoComplete,
  fieldErrors,
  submitError,
  statusMessage,
  isSubmitting,
  onEmailChange,
  onPasswordChange,
  onSubmit,
  footer,
}: AuthCredentialsFormProps) {
  const emailId = `${idPrefix}-email`;
  const passwordId = `${idPrefix}-password`;

  return (
    <section className="mx-auto max-w-md rounded-xl border border-neutral-200 bg-white p-6 shadow-xs">
      <h1 className="text-2xl font-bold text-neutral-900">{title}</h1>
      {statusMessage ? (
        <p
          role="status"
          className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
        >
          {statusMessage}
        </p>
      ) : null}
      {submitError ? (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
        >
          {submitError}
        </p>
      ) : null}
      <form className="mt-5 space-y-4" onSubmit={onSubmit} noValidate>
        <div>
          <label
            htmlFor={emailId}
            className="block text-sm font-medium text-neutral-700"
          >
            Email
          </label>
          <input
            id={emailId}
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => onEmailChange(event.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={
              fieldErrors.email ? `${emailId}-error` : undefined
            }
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-orange-500 focus:outline-none"
          />
          {fieldErrors.email ? (
            <p
              id={`${emailId}-error`}
              role="alert"
              className="mt-1 text-xs text-rose-600"
            >
              {fieldErrors.email}
            </p>
          ) : null}
        </div>
        <div>
          <label
            htmlFor={passwordId}
            className="block text-sm font-medium text-neutral-700"
          >
            Password
          </label>
          <input
            id={passwordId}
            name="password"
            type="password"
            autoComplete={passwordAutoComplete}
            value={password}
            onChange={(event) => onPasswordChange(event.target.value)}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={
              fieldErrors.password ? `${passwordId}-error` : undefined
            }
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-orange-500 focus:outline-none"
          />
          {fieldErrors.password ? (
            <p
              id={`${passwordId}-error`}
              role="alert"
              className="mt-1 text-xs text-rose-600"
            >
              {fieldErrors.password}
            </p>
          ) : null}
        </div>
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitLabel}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-neutral-600">{footer}</p>
    </section>
  );
}

import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError } from "../../lib/api-client";
import { registerUser } from "./auth.api";
import {
  normalizeEmail,
  validateAuthCredentials,
  type AuthValidationErrors,
} from "./auth.validation";

export function RegisterPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<AuthValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }
    setSubmitError(null);
    const errors = validateAuthCredentials(email, password);
    setFieldErrors(errors);
    if (errors.email || errors.password) {
      return;
    }

    setIsSubmitting(true);
    try {
      await registerUser({
        email: normalizeEmail(email),
        password,
      });

      navigate("/login", {
        replace: true,
        state: { registeredMessage: "Account created. Please sign in." },
      });
    } catch (error) {
      if (error instanceof ApiError) {
        setSubmitError(error.message);
      } else {
        setSubmitError("Unable to create account. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mx-auto max-w-md rounded-xl border border-neutral-200 bg-white p-6 shadow-xs">
      <h1 className="text-2xl font-bold text-neutral-900">Create account</h1>
      {submitError ? (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
        >
          {submitError}
        </p>
      ) : null}
      <form className="mt-5 space-y-4" onSubmit={handleSubmit} noValidate>
        <div>
          <label
            htmlFor="register-email"
            className="block text-sm font-medium text-neutral-700"
          >
            Email
          </label>
          <input
            id="register-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={
              fieldErrors.email ? "register-email-error" : undefined
            }
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-orange-500 focus:outline-none"
          />
          {fieldErrors.email ? (
            <p
              id="register-email-error"
              role="alert"
              className="mt-1 text-xs text-rose-600"
            >
              {fieldErrors.email}
            </p>
          ) : null}
        </div>
        <div>
          <label
            htmlFor="register-password"
            className="block text-sm font-medium text-neutral-700"
          >
            Password
          </label>
          <input
            id="register-password"
            name="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={
              fieldErrors.password ? "register-password-error" : undefined
            }
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-orange-500 focus:outline-none"
          />
          {fieldErrors.password ? (
            <p
              id="register-password-error"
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
          Create account
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-neutral-600">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-orange-600 hover:underline">
          Sign in
        </Link>
      </p>
    </section>
  );
}

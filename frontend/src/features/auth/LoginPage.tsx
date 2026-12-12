import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ApiError } from "../../lib/api-client";
import { loginUser } from "./auth.api";
import {
  normalizeEmail,
  validateAuthCredentials,
  type AuthValidationErrors,
} from "./auth.validation";
import { useAuth } from "./AuthContext";
import { getSafeRedirectTarget } from "./redirect";

interface LoginLocationState {
  registeredMessage?: string;
  from?: string;
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setSession } = useAuth();
  const state = (location.state ?? null) as LoginLocationState | null;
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
      const response = await loginUser({
        email: normalizeEmail(email),
        password,
      });
      setSession({
        accessToken: response.accessToken,
        user: response.user,
      });
      navigate(getSafeRedirectTarget(state?.from), { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        setSubmitError(error.message);
      } else {
        setSubmitError("Unable to sign in. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mx-auto max-w-md rounded-xl border border-neutral-200 bg-white p-6 shadow-xs">
      <h1 className="text-2xl font-bold text-neutral-900">Sign in</h1>
      {submitError ? (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
        >
          {submitError}
        </p>
      ) : null}
      {state?.registeredMessage ? (
        <p
          role="status"
          className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
        >
          {state.registeredMessage}
        </p>
      ) : null}
      <form className="mt-5 space-y-4" onSubmit={handleSubmit} noValidate>
        <div>
          <label
            htmlFor="login-email"
            className="block text-sm font-medium text-neutral-700"
          >
            Email
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={
              fieldErrors.email ? "login-email-error" : undefined
            }
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-orange-500 focus:outline-none"
          />
          {fieldErrors.email ? (
            <p
              id="login-email-error"
              role="alert"
              className="mt-1 text-xs text-rose-600"
            >
              {fieldErrors.email}
            </p>
          ) : null}
        </div>
        <div>
          <label
            htmlFor="login-password"
            className="block text-sm font-medium text-neutral-700"
          >
            Password
          </label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={
              fieldErrors.password ? "login-password-error" : undefined
            }
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-orange-500 focus:outline-none"
          />
          {fieldErrors.password ? (
            <p
              id="login-password-error"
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
          Sign in
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-neutral-600">
        New to EventManager?{" "}
        <Link
          to="/register"
          className="font-medium text-orange-600 hover:underline"
        >
          Create account
        </Link>
      </p>
    </section>
  );
}

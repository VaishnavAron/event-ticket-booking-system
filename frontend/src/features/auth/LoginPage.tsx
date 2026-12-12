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
import { AuthCredentialsForm } from "./AuthCredentialsForm";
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
    <AuthCredentialsForm
      idPrefix="login"
      title="Sign in"
      submitLabel="Sign in"
      email={email}
      password={password}
      passwordAutoComplete="current-password"
      fieldErrors={fieldErrors}
      submitError={submitError}
      statusMessage={state?.registeredMessage}
      isSubmitting={isSubmitting}
      onEmailChange={setEmail}
      onPasswordChange={setPassword}
      onSubmit={handleSubmit}
      footer={
        <>
          New to EventManager?{" "}
          <Link
            to="/register"
            className="font-medium text-orange-600 hover:underline"
          >
            Create account
          </Link>
        </>
      }
    />
  );
}

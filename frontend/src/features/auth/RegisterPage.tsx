import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError } from "../../lib/api-client";
import { registerUser } from "./auth.api";
import {
  normalizeEmail,
  validateAuthCredentials,
  type AuthValidationErrors,
} from "./auth.validation";
import { AuthCredentialsForm } from "./AuthCredentialsForm";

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
    <AuthCredentialsForm
      idPrefix="register"
      title="Create account"
      submitLabel="Create account"
      email={email}
      password={password}
      passwordAutoComplete="new-password"
      fieldErrors={fieldErrors}
      submitError={submitError}
      isSubmitting={isSubmitting}
      onEmailChange={setEmail}
      onPasswordChange={setPassword}
      onSubmit={handleSubmit}
      footer={
        <>
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-medium text-orange-600 hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    />
  );
}

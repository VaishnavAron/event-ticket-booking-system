const EMAIL_PATTERN =
  /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;
const utf8Encoder = new TextEncoder();

export interface AuthValidationErrors {
  email?: string;
  password?: string;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateAuthCredentials(
  rawEmail: string,
  password: string,
): AuthValidationErrors {
  const errors: AuthValidationErrors = {};
  const email = normalizeEmail(rawEmail);

  if (!email || !EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (Array.from(password).length < 8) {
    errors.password = "Password must be at least 8 characters.";
  } else if (utf8Encoder.encode(password).length > 72) {
    errors.password = "Password must be at most 72 UTF-8 bytes.";
  }

  return errors;
}

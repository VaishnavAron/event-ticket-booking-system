import type { AuthSession, AuthUser } from "./AuthContext";

export const AUTH_STORAGE_KEY = "eventmanager.auth.session";

function decodeBase64Url(segment: string): string {
  const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padding = (4 - (normalized.length % 4)) % 4;
  return window.atob(`${normalized}${"=".repeat(padding)}`);
}

function isJwtMalformedOrExpired(
  accessToken: string,
  nowMs: number = Date.now(),
): boolean {
  const parts = accessToken.split(".");
  if (parts.length !== 3) {
    return false;
  }
  if (!parts[0] || !parts[1] || !parts[2]) {
    return true;
  }
  try {
    const decoded = decodeBase64Url(parts[1]);
    const payload: unknown = JSON.parse(decoded);
    if (typeof payload !== "object" || payload === null) {
      return true;
    }
    const exp = (payload as { exp?: unknown }).exp;
    if (typeof exp === "number" && exp * 1000 <= nowMs) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

function isValidAuthUser(value: unknown): value is AuthUser {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    candidate.id.length > 0 &&
    typeof candidate.email === "string" &&
    candidate.email.length > 0 &&
    (candidate.role === "USER" || candidate.role === "ADMIN")
  );
}

export function clearStoredAuthSession(): void {
  try {
    window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Ignore storage access errors in restricted environments.
  }
}

export function writeStoredAuthSession(session: AuthSession): void {
  try {
    window.sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota or access errors.
  }
}

export function readStoredAuthSession(
  nowMs: number = Date.now(),
): AuthSession | null {
  let raw: string | null = null;
  try {
    raw = window.sessionStorage.getItem(AUTH_STORAGE_KEY);
  } catch {
    return null;
  }

  if (!raw) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      clearStoredAuthSession();
      return null;
    }
    const candidate = parsed as Record<string, unknown>;
    if (
      typeof candidate.accessToken !== "string" ||
      candidate.accessToken.trim().length === 0 ||
      !isValidAuthUser(candidate.user)
    ) {
      clearStoredAuthSession();
      return null;
    }
    if (isJwtMalformedOrExpired(candidate.accessToken, nowMs)) {
      clearStoredAuthSession();
      return null;
    }
    return {
      accessToken: candidate.accessToken,
      user: candidate.user,
    };
  } catch {
    clearStoredAuthSession();
    return null;
  }
}

export function getSafeRedirectTarget(from: unknown): string {
  if (typeof from !== "string") {
    return "/";
  }

  const trimmed = from.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\")
  ) {
    return "/";
  }

  const pathname = trimmed.split(/[?#]/, 1)[0];
  if (pathname === "/login" || pathname === "/register") {
    return "/";
  }

  return trimmed;
}

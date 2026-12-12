export interface FieldErrorDetail {
  field: string;
  message: string;
}

interface ErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
    details?: FieldErrorDetail[];
  };
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: FieldErrorDetail[];

  constructor(
    status: number,
    code: string,
    message: string,
    details: FieldErrorDetail[] = [],
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function formatApiErrorMessage(error: ApiError): string {
  if (error.details.length === 0) {
    return error.message;
  }
  const detailText = error.details
    .map((detail) => `${detail.field}: ${detail.message}`)
    .join(" ");
  return `${error.message} ${detailText}`;
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  accessToken?: string | null;
  onUnauthorized?: (tokenUsed: string) => void;
}

function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL;
  const baseUrl =
    typeof configured === "string" && configured.trim().length > 0
      ? configured.trim()
      : "http://localhost:3000";
  return baseUrl.replace(/\/+$/, "");
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { method = "GET", body, accessToken, onUnauthorized } = options;
  const headers: Record<string, string> = {};

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Unable to reach the server. Please check your connection and try again.",
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const envelope = (payload ?? {}) as ErrorEnvelope;
    const code = envelope.error?.code ?? "REQUEST_FAILED";
    const message =
      envelope.error?.message ?? "Request failed. Please try again.";
    const details = Array.isArray(envelope.error?.details)
      ? envelope.error.details
      : [];

    if (response.status === 401 && accessToken && onUnauthorized) {
      onUnauthorized(accessToken);
    }

    throw new ApiError(response.status, code, message, details);
  }

  return payload as T;
}

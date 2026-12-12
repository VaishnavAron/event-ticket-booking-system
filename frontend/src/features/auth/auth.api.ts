import { apiRequest } from "../../lib/api-client";
import type { AuthUser } from "./AuthContext";

export interface CredentialsPayload {
  email: string;
  password: string;
}

export interface RegisterResponse {
  user: AuthUser;
}

export interface LoginResponse {
  accessToken: string;
  user: AuthUser;
}

export function registerUser(
  payload: CredentialsPayload,
): Promise<RegisterResponse> {
  return apiRequest<RegisterResponse>("/api/auth/register", {
    method: "POST",
    body: payload,
  });
}

export function loginUser(payload: CredentialsPayload): Promise<LoginResponse> {
  return apiRequest<LoginResponse>("/api/auth/login", {
    method: "POST",
    body: payload,
  });
}

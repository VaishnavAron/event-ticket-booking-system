import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { apiRequest } from "../../lib/api-client";
import { server } from "../../test/server";

describe("Protected API client", () => {
  it("sends Authorization Bearer token on protected API requests", async () => {
    let authHeader: string | null = null;
    server.use(
      http.get("http://localhost:3000/api/bookings/me", ({ request }) => {
        authHeader = request.headers.get("authorization");
        return HttpResponse.json({ bookings: [] }, { status: 200 });
      }),
    );

    const result = await apiRequest<{ bookings: unknown[] }>(
      "/api/bookings/me",
      { accessToken: "jwt-token-1" },
    );

    expect(authHeader).toBe("Bearer jwt-token-1");
    expect(result).toEqual({ bookings: [] });
  });
});

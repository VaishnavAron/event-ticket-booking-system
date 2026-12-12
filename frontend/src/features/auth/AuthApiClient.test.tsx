import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AuthProvider, useAuth } from "./AuthContext";
import { LoginPage } from "./LoginPage";
import { ProtectedRoute } from "./ProtectedRoute";
import { apiRequest } from "../../lib/api-client";
import { server } from "../../test/server";

function LocationObserver() {
  const location = useLocation();
  return <span data-testid="location-pathname">{location.pathname}</span>;
}

function ProtectedHarness() {
  const { accessToken, clearSession, setSession } = useAuth();

  async function handleFetch() {
    try {
      await apiRequest("/api/bookings/me", {
        accessToken,
        onUnauthorized: clearSession,
      });
    } catch {
      // Handled by session clear on 401.
    }
  }

  return (
    <div>
      <button type="button" onClick={handleFetch}>
        Load bookings
      </button>
      <button
        type="button"
        onClick={() =>
          setSession({
            accessToken: "jwt-token-2",
            user: { id: "usr_2", email: "new@example.com", role: "USER" },
          })
        }
      >
        Switch session
      </button>
    </div>
  );
}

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

  it("clears session and redirects to /login without a loop when a protected API returns 401", async () => {
    server.use(
      http.post("http://localhost:3000/api/auth/login", () => {
        return HttpResponse.json(
          {
            accessToken: "jwt-token-1",
            user: { id: "usr_1", email: "sam@example.com", role: "USER" },
          },
          { status: 200 },
        );
      }),
      http.get("http://localhost:3000/api/bookings/me", () => {
        return HttpResponse.json(
          {
            error: {
              code: "UNAUTHENTICATED",
              message: "Authentication required.",
              details: [],
            },
          },
          { status: 401 },
        );
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/protected"]}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/protected" element={<ProtectedHarness />} />
            </Route>
          </Routes>
          <LocationObserver />
        </AuthProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await user.click(
      await screen.findByRole("button", { name: "Load bookings" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Sign in" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("location-pathname")).toHaveTextContent("/login");
  });

  it("ignores stale 401 responses after a newer session is established", async () => {
    let releaseUnauthorized!: () => void;
    const unauthorizedGate = new Promise<void>((resolve) => {
      releaseUnauthorized = resolve;
    });

    server.use(
      http.post("http://localhost:3000/api/auth/login", () => {
        return HttpResponse.json(
          {
            accessToken: "jwt-token-1",
            user: { id: "usr_1", email: "sam@example.com", role: "USER" },
          },
          { status: 200 },
        );
      }),
      http.get("http://localhost:3000/api/bookings/me", async () => {
        await unauthorizedGate;
        return HttpResponse.json(
          {
            error: {
              code: "UNAUTHENTICATED",
              message: "Expired token.",
              details: [],
            },
          },
          { status: 401 },
        );
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/protected"]}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/protected" element={<ProtectedHarness />} />
            </Route>
          </Routes>
          <LocationObserver />
        </AuthProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await user.click(
      await screen.findByRole("button", { name: "Load bookings" }),
    );
    await user.click(screen.getByRole("button", { name: "Switch session" }));
    releaseUnauthorized();

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByTestId("location-pathname")).toHaveTextContent(
      "/protected",
    );
    expect(
      screen.queryByRole("heading", { name: "Sign in" }),
    ).not.toBeInTheDocument();
  });
});

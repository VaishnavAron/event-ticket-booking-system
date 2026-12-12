import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { App } from "../../app/App";
import { server } from "../../test/server";

function LocationObserver() {
  const location = useLocation();
  return (
    <span data-testid="location-pathname">
      {location.pathname}
      {location.search}
    </span>
  );
}

describe("Authentication routing", () => {
  beforeEach(() => {
    server.use(
      http.get("http://localhost:3000/api/events", () => {
        return HttpResponse.json({ events: [] }, { status: 200 });
      }),
      http.get("http://localhost:3000/api/bookings/me", () => {
        return HttpResponse.json({ bookings: [] }, { status: 200 });
      }),
    );
  });

  it("redirects an unauthenticated visitor on /my-bookings to /login and displays Sign in", () => {
    render(
      <MemoryRouter initialEntries={["/my-bookings"]}>
        <App />
        <LocationObserver />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("location-pathname")).toHaveTextContent("/login");
    expect(
      screen.getByRole("heading", { name: "Sign in" }),
    ).toBeInTheDocument();
  });

  it("keeps a guest on the public homepage with a Sign in link and no protected requests", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <App />
        <LocationObserver />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("location-pathname")).toHaveTextContent(/^\/$/);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/login",
    );
  });

  it("returns to the originally requested safe internal destination after login", async () => {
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
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/my-bookings?tab=upcoming"]}>
        <App />
        <LocationObserver />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("location-pathname")).toHaveTextContent("/login");

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("heading", { name: "My Bookings" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /log out/i })).toBeInTheDocument();
    expect(screen.getByTestId("location-pathname")).toHaveTextContent(
      "/my-bookings?tab=upcoming",
    );
  });

  it("preserves the authenticated session across SPA navigation and permits protected access", async () => {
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
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
        <LocationObserver />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("heading", { name: "Upcoming events" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /log out/i })).toBeInTheDocument();
    expect(screen.getByTestId("location-pathname")).toHaveTextContent(/^\/$/);

    await user.click(screen.getByRole("link", { name: "My Bookings" }));

    expect(screen.getByTestId("location-pathname")).toHaveTextContent(
      "/my-bookings",
    );
    expect(
      await screen.findByRole("heading", { name: "My Bookings" }),
    ).toBeInTheDocument();
    expect(screen.getByText("sam@example.com")).toBeInTheDocument();
  });

  it("clears session on logout, returns home, and prevents protected access", async () => {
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
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
        <LocationObserver />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await user.click(await screen.findByRole("link", { name: "My Bookings" }));
    expect(screen.getByTestId("location-pathname")).toHaveTextContent(
      "/my-bookings",
    );

    await user.click(screen.getByRole("button", { name: /log out/i }));

    expect(screen.getByTestId("location-pathname")).toHaveTextContent(/^\/$/);
    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /log out/i }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "My Bookings" }));
    expect(screen.getByTestId("location-pathname")).toHaveTextContent("/login");
  });

  it("F8.01 persists login in sessionStorage, restores USER and ADMIN sessions on remount, and clears storage on logout", async () => {
    const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const payload = btoa(JSON.stringify({ sub: "usr_1", exp: futureExp }));
    const validJwt = `${header}.${payload}.sig`;

    server.use(
      http.post("http://localhost:3000/api/auth/login", () => {
        return HttpResponse.json(
          {
            accessToken: validJwt,
            user: { id: "usr_1", email: "admin@example.com", role: "ADMIN" },
          },
          { status: 200 },
        );
      }),
      http.get("http://localhost:3000/api/events", () =>
        HttpResponse.json({
          events: [
            {
              id: "evt-1",
              eventCode: "LIVE-2027",
              name: "Refreshed Event",
              venue: "City Hall, Pune",
              category: "concert",
              startsAt: "2027-02-20T13:30:00.000Z",
              ticketPrice: "500.00",
              availableSeats: 19,
            },
          ],
        }),
      ),
    );

    const user = userEvent.setup();
    const { unmount } = render(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
        <LocationObserver />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "admin@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("button", { name: /log out/i }),
    ).toBeInTheDocument();
    expect(window.sessionStorage.length).toBeGreaterThan(0);

    unmount();

    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <App />
        <LocationObserver />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: /admin dashboard/i }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Refreshed Event")).toBeInTheDocument();
    expect(screen.getByText("19")).toBeInTheDocument();
    expect(screen.getByTestId("location-pathname")).toHaveTextContent("/admin");

    await user.click(screen.getByRole("button", { name: /log out/i }));
    expect(window.sessionStorage.length).toBe(0);
    expect(screen.getByTestId("location-pathname")).toHaveTextContent(/^\/$/);
  });

  it("F8.02 safely discards expired, malformed, or corrupted sessionStorage auth state", () => {
    const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const pastExp = Math.floor(Date.now() / 1000) - 60;
    const expiredPayload = btoa(JSON.stringify({ sub: "usr_1", exp: pastExp }));
    const expiredJwt = `${header}.${expiredPayload}.sig`;

    window.sessionStorage.setItem(
      "eventmanager.auth.session",
      JSON.stringify({
        accessToken: expiredJwt,
        user: { id: "usr_1", email: "sam@example.com", role: "USER" },
      }),
    );

    const { unmount } = render(
      <MemoryRouter initialEntries={["/my-bookings"]}>
        <App />
        <LocationObserver />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("location-pathname")).toHaveTextContent("/login");
    expect(window.sessionStorage.getItem("eventmanager.auth.session")).toBeNull();
    unmount();

    window.sessionStorage.setItem("eventmanager.auth.session", "{corrupted-json");
    const { unmount: unmountCorrupted } = render(
      <MemoryRouter initialEntries={["/my-bookings"]}>
        <App />
        <LocationObserver />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("location-pathname")).toHaveTextContent("/login");
    expect(window.sessionStorage.getItem("eventmanager.auth.session")).toBeNull();
    unmountCorrupted();

    window.sessionStorage.setItem(
      "eventmanager.auth.session",
      JSON.stringify({
        accessToken: "bad.jwt.payload",
        user: { id: "usr_1", email: "sam@example.com", role: "ADMIN" },
      }),
    );
    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <App />
        <LocationObserver />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("location-pathname")).toHaveTextContent("/login");
    expect(window.sessionStorage.getItem("eventmanager.auth.session")).toBeNull();
  });

  it("F8.03 clears restored sessionStorage state when a protected API returns 401", async () => {
    const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const payload = btoa(JSON.stringify({ sub: "usr_1", exp: futureExp }));
    const validJwt = `${header}.${payload}.sig`;

    window.sessionStorage.setItem(
      "eventmanager.auth.session",
      JSON.stringify({
        accessToken: validJwt,
        user: { id: "usr_1", email: "sam@example.com", role: "USER" },
      }),
    );

    server.use(
      http.get("http://localhost:3000/api/bookings/me", () =>
        HttpResponse.json(
          {
            error: {
              code: "UNAUTHORIZED",
              message: "Invalid or expired token.",
            },
          },
          { status: 401 },
        ),
      ),
    );

    render(
      <MemoryRouter initialEntries={["/my-bookings"]}>
        <App />
        <LocationObserver />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("location-pathname")).toHaveTextContent(
        "/login",
      );
    });
    expect(window.sessionStorage.getItem("eventmanager.auth.session")).toBeNull();
  });
});

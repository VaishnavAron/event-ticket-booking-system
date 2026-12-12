import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { App } from "../../app/App";
import { server } from "../../test/server";

function LocationObserver() {
  const location = useLocation();
  return <span data-testid="location-pathname">{location.pathname}</span>;
}

describe("Login page", () => {
  beforeEach(() => {
    server.use(
      http.get("http://localhost:3000/api/events", () => {
        return HttpResponse.json({ events: [] }, { status: 200 });
      }),
    );
  });

  it("renders an accessible email and password form when navigating to /login", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/"]}>
        <App />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("link", { name: "Sign in" }));

    expect(
      screen.getByRole("heading", { name: "Sign in" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toHaveAttribute("type", "email");
    expect(screen.getByLabelText(/password/i)).toHaveAttribute(
      "type",
      "password",
    );
    expect(
      screen.getByRole("button", { name: "Sign in" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /create account/i }),
    ).toHaveAttribute("href", "/register");
  });

  it("shows validation feedback and does not submit when login input is invalid", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "bad-email");
    await user.type(screen.getByLabelText(/password/i), "123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      screen.getByText(/enter a valid email address/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/password must be at least 8 characters/i),
    ).toBeInTheDocument();
  });

  it("submits normalized credentials, establishes in-memory session, and navigates to homepage", async () => {
    let capturedBody: unknown = null;
    server.use(
      http.post("http://localhost:3000/api/auth/login", async ({ request }) => {
        capturedBody = await request.json();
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

    await user.type(screen.getByLabelText(/email/i), "  Sam@Example.com ");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("heading", { name: "Upcoming events" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /log out/i })).toBeInTheDocument();
    expect(screen.getByText("sam@example.com")).toBeInTheDocument();
    expect(screen.getByTestId("location-pathname")).toHaveTextContent(/^\/$/);
    expect(capturedBody).toEqual({
      email: "sam@example.com",
      password: "password123",
    });
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it("displays an error and remains unauthenticated when credentials are invalid", async () => {
    server.use(
      http.post("http://localhost:3000/api/auth/login", () => {
        return HttpResponse.json(
          {
            error: {
              code: "INVALID_CREDENTIALS",
              message: "Invalid email or password.",
              details: [],
            },
          },
          { status: 401 },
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
    await user.type(screen.getByLabelText(/password/i), "wrongpassword");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByText("Invalid email or password."),
    ).toBeInTheDocument();
    expect(screen.getByTestId("location-pathname")).toHaveTextContent("/login");
    expect(
      screen.queryByRole("button", { name: /log out/i }),
    ).not.toBeInTheDocument();
  });

  it("displays a recoverable error on network failure and allows retrying", async () => {
    let attempts = 0;
    server.use(
      http.post("http://localhost:3000/api/auth/login", () => {
        attempts += 1;
        if (attempts === 1) {
          return HttpResponse.error();
        }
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
      await screen.findByText(/unable to reach the server/i),
    ).toBeInTheDocument();
    expect(screen.getByTestId("location-pathname")).toHaveTextContent("/login");

    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(
      await screen.findByRole("heading", { name: "Upcoming events" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /log out/i })).toBeInTheDocument();
    expect(screen.getByTestId("location-pathname")).toHaveTextContent(/^\/$/);
  });

  it("prevents duplicate requests while login submission is pending", async () => {
    let requestCount = 0;
    let releaseLogin!: () => void;
    const loginGate = new Promise<void>((resolve) => {
      releaseLogin = resolve;
    });

    server.use(
      http.post("http://localhost:3000/api/auth/login", async () => {
        requestCount += 1;
        await loginGate;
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

    const submitButton = screen.getByRole("button", { name: "Sign in" });
    await user.click(submitButton);

    expect(submitButton).toBeDisabled();
    await user.click(submitButton);
    expect(requestCount).toBe(1);

    releaseLogin();
    expect(
      await screen.findByRole("heading", { name: "Upcoming events" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /log out/i })).toBeInTheDocument();
  });
});

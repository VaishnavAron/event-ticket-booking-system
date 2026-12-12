import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "../../app/App";
import { server } from "../../test/server";

function LocationObserver() {
  const location = useLocation();
  return <span data-testid="location-pathname">{location.pathname}</span>;
}

describe("Registration page", () => {
  it("renders an accessible registration form when navigating to /register", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("link", { name: /create account/i }));

    expect(
      screen.getByRole("heading", { name: "Create account" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toHaveAttribute("type", "email");
    expect(screen.getByLabelText(/password/i)).toHaveAttribute(
      "type",
      "password",
    );
    expect(
      screen.getByRole("button", { name: "Create account" }),
    ).toBeInTheDocument();
    const main = screen.getByRole("main");
    expect(
      within(main).getByRole("link", { name: "Sign in" }),
    ).toHaveAttribute("href", "/login");
  });

  it("shows validation feedback and does not submit when registration input is invalid", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/register"]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "not-an-email");
    await user.type(screen.getByLabelText(/password/i), "short");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      screen.getByText(/enter a valid email address/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/password must be at least 8 characters/i),
    ).toBeInTheDocument();
  });

  it("submits normalized credentials and redirects to login with success feedback", async () => {
    let capturedBody: unknown = null;
    server.use(
      http.post("http://localhost:3000/api/auth/register", async ({ request }) => {
        capturedBody = await request.json();
        return HttpResponse.json(
          { user: { id: "usr_1", email: "sam@example.com", role: "USER" } },
          { status: 201 },
        );
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/register"]}>
        <App />
        <LocationObserver />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "  Sam@Example.com ");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      await screen.findByRole("heading", { name: "Sign in" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("location-pathname")).toHaveTextContent("/login");
    expect(
      screen.getByText(/account created\. please sign in\./i),
    ).toBeInTheDocument();
    expect(capturedBody).toEqual({
      email: "sam@example.com",
      password: "password123",
    });
  });

  it("displays a meaningful error and creates no session on duplicate registration", async () => {
    server.use(
      http.post("http://localhost:3000/api/auth/register", () => {
        return HttpResponse.json(
          {
            error: {
              code: "EMAIL_ALREADY_REGISTERED",
              message: "An account with this email already exists.",
              details: [],
            },
          },
          { status: 409 },
        );
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/register"]}>
        <App />
        <LocationObserver />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      await screen.findByText("An account with this email already exists."),
    ).toBeInTheDocument();
    expect(screen.getByTestId("location-pathname")).toHaveTextContent(
      "/register",
    );
    expect(
      within(screen.getByRole("banner")).getByRole("link", { name: "Sign in" }),
    ).toBeInTheDocument();
  });

  it("counts Unicode code points rather than UTF-16 code units for password minimum length", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/register"]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "😀😀😀😀");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      screen.getByText(/password must be at least 8 characters/i),
    ).toBeInTheDocument();
  });

  it("rejects emails with consecutive dots such as sam..user@example.com", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/register"]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam..user@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      screen.getByText(/enter a valid email address/i),
    ).toBeInTheDocument();
  });
});

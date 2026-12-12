import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "../../app/App";
import { server } from "../../test/server";

function LocationObserver() {
  const location = useLocation();
  return <div data-testid="location-pathname">{location.pathname}</div>;
}

describe("Admin Dashboard and Event Management", () => {
  it("F6.01 blocks non-admin users from admin navigation, direct /admin access, and admin mutations", async () => {
    let adminMutationCalled = false;

    server.use(
      http.post("http://localhost:3000/api/auth/login", () =>
        HttpResponse.json({
          accessToken: "user-jwt",
          user: {
            id: "user-1",
            email: "user@example.com",
            role: "USER",
          },
        }),
      ),
      http.get("http://localhost:3000/api/events", () =>
        HttpResponse.json({ events: [] }),
      ),
      http.post("http://localhost:3000/api/events", () => {
        adminMutationCalled = true;
        return HttpResponse.json({}, { status: 201 });
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <App />
        <LocationObserver />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { name: /sign in/i }),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email/i), "user@example.com");
    await user.type(screen.getByLabelText(/password/i), "Password123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByTestId("location-pathname")).toHaveTextContent("/");
    });

    expect(
      screen.queryByRole("heading", { name: /admin dashboard/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /admin/i }),
    ).not.toBeInTheDocument();
    expect(adminMutationCalled).toBe(false);
  });
});

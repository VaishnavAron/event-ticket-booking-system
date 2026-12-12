import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "../../app/App";
import { server } from "../../test/server";

describe("Home page upcoming events", () => {
  it("loads and renders upcoming events from the API for an authenticated user", async () => {
    let eventsAuthHeader: string | null = null;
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
      http.get("http://localhost:3000/api/events", ({ request }) => {
        eventsAuthHeader = request.headers.get("authorization");
        return HttpResponse.json(
          {
            events: [
              {
                id: "evt_1",
                eventCode: "DEMO-MUM-01",
                name: "Harbour After Dark",
                venue: "Lantern Dock Hall, Mumbai",
                category: "concert",
                startsAt: "2027-06-05T19:30:00+05:30",
                ticketPrice: "850.00",
                availableSeats: 72,
              },
              {
                id: "evt_2",
                eventCode: "DEMO-HYD-01",
                name: "Indigo Frequency",
                venue: "Quartz Courtyard, Hyderabad",
                category: "concert",
                startsAt: "2027-07-03T20:00:00+05:30",
                ticketPrice: "1250.50",
                availableSeats: 0,
              },
            ],
          },
          { status: 200 },
        );
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("heading", { name: "Harbour After Dark" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Lantern Dock Hall, Mumbai")).toBeInTheDocument();
    expect(screen.getByText(/850\.00/)).toBeInTheDocument();
    expect(screen.getByText(/72 seats left/i)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /book tickets/i }),
    ).toHaveAttribute("href", "/events/evt_1");

    expect(
      screen.getByRole("heading", { name: "Indigo Frequency" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Quartz Courtyard, Hyderabad")).toBeInTheDocument();
    expect(screen.getByText(/1,250\.50/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /sold out/i }),
    ).toBeDisabled();
    expect(eventsAuthHeader).toBe("Bearer jwt-token-1");
  });

  it("displays a useful empty state when no upcoming events are returned", async () => {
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
      http.get("http://localhost:3000/api/events", () => {
        return HttpResponse.json({ events: [] }, { status: 200 });
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("heading", { name: "No upcoming events right now" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/no scheduled upcoming events available/i),
    ).toBeInTheDocument();
  });
});

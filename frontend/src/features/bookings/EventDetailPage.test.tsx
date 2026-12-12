import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "../../app/App";
import { server } from "../../test/server";

const SOLD_OUT_EVENT_ID = "9b826634-f526-4c26-a1f1-b080f0ac5e4a";

describe("Event detail and booking", () => {
  it("F4.01 prevents booking when an event is sold out", async () => {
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
        return HttpResponse.json(
          {
            events: [
              {
                id: SOLD_OUT_EVENT_ID,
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
      <MemoryRouter initialEntries={[`/events/${SOLD_OUT_EVENT_ID}`]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("heading", { name: "Indigo Frequency" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Quartz Courtyard, Hyderabad")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /sold out/i }),
    ).toBeDisabled();
  });

  it("F4.02 prevents booking when an event has already started", async () => {
    const startedEventId = "2f4a99d1-7b4d-4f88-a5a2-222222222222";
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
        return HttpResponse.json(
          {
            events: [
              {
                id: startedEventId,
                eventCode: "PAST-01",
                name: "Morning Keynote",
                venue: "Main Auditorium, Pune",
                category: "conference",
                startsAt: "2020-01-01T10:00:00Z",
                ticketPrice: "500.00",
                availableSeats: 25,
              },
            ],
          },
          { status: 200 },
        );
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={[`/events/${startedEventId}`]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("heading", { name: "Morning Keynote" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /event started/i }),
    ).toBeDisabled();
  });
});

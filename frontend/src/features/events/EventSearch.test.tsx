import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "../../app/App";
import { server } from "../../test/server";

describe("Event search and filters", () => {
  it("F3.01 searches by event name, sends encoded query, and renders returned results", async () => {
    let capturedSearchQuery: string | null = null;
    let capturedAuthHeader: string | null = null;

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
                id: "evt_1",
                eventCode: "DEMO-MUM-01",
                name: "Harbour After Dark",
                venue: "Lantern Dock Hall, Mumbai",
                category: "concert",
                startsAt: "2027-06-05T19:30:00+05:30",
                ticketPrice: "850.00",
                availableSeats: 72,
              },
            ],
          },
          { status: 200 },
        );
      }),
      http.get("http://localhost:3000/api/events/search", ({ request }) => {
        const url = new URL(request.url);
        capturedSearchQuery = url.searchParams.get("name");
        capturedAuthHeader = request.headers.get("authorization");
        return HttpResponse.json(
          {
            events: [
              {
                id: "evt_9",
                eventCode: "JAZZ-01",
                name: "Jazz & Blues Night",
                venue: "City Hall, Mumbai",
                category: "concert",
                startsAt: "2027-07-01T19:00:00+05:30",
                ticketPrice: "650.00",
                availableSeats: 20,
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

    await user.type(screen.getByLabelText(/search events/i), "Jazz & Blues");
    await user.click(screen.getByRole("button", { name: /^search$/i }));

    expect(
      await screen.findByRole("heading", { name: "Jazz & Blues Night" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Harbour After Dark")).not.toBeInTheDocument();
    expect(capturedSearchQuery).toBe("Jazz & Blues");
    expect(capturedAuthHeader).toBe("Bearer jwt-token-1");
  });
});

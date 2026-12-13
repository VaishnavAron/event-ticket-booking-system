import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, useNavigate } from "react-router-dom";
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

  it("F4.03 submits a valid ticket quantity, displays server confirmation, and refreshes availability", async () => {
    const eventId = "11111111-1111-4111-8111-111111111111";
    let capturedBody: unknown = null;
    let capturedAuth: string | null = null;
    let availableSeats = 10;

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
                id: eventId,
                eventCode: "DEMO-MUM-01",
                name: "Harbour After Dark",
                venue: "Lantern Dock Hall, Mumbai",
                category: "concert",
                startsAt: "2027-06-05T19:30:00+05:30",
                ticketPrice: "850.00",
                availableSeats,
              },
            ],
          },
          { status: 200 },
        );
      }),
      http.post(
        `http://localhost:3000/api/events/${eventId}/book`,
        async ({ request }) => {
          capturedBody = await request.json();
          capturedAuth = request.headers.get("authorization");
          availableSeats = 8;
          return HttpResponse.json(
            {
              booking: {
                id: "bkg_1",
                userId: "usr_1",
                event: {
                  id: eventId,
                  name: "Harbour After Dark",
                  startsAt: "2027-06-05T14:00:00.000Z",
                },
                tickets: 2,
                totalPrice: "1700.00",
                bookedAt: "2027-01-01T10:00:00.000Z",
                status: "CONFIRMED",
              },
            },
            { status: 201 },
          );
        },
      ),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={[`/events/${eventId}`]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await user.click(
      await screen.findByRole("button", { name: /book tickets/i }),
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    const qtyInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, "2");
    expect(screen.getByRole("dialog")).toHaveTextContent(/1,700\.00/);

    await user.click(screen.getByRole("button", { name: /confirm booking/i }));

    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
    expect(screen.getByText(/bkg_1/)).toBeInTheDocument();
    expect(screen.getByText(/CONFIRMED/)).toBeInTheDocument();
    expect(await screen.findByText(/8 seats available/i)).toBeInTheDocument();
    expect(capturedBody).toEqual({ tickets: 2 });
    expect(capturedAuth).toBe("Bearer jwt-token-1");
  });

  it("F4.04 displays conflict feedback, refreshes availability, and avoids false success on 409 INSUFFICIENT_SEATS", async () => {
    const eventId = "22222222-2222-4222-8222-222222222222";
    let availableSeats = 5;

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
                id: eventId,
                eventCode: "DEMO-CHE-01",
                name: "The Paper Lighthouse",
                venue: "Windward Playhouse, Chennai",
                category: "theatre",
                startsAt: "2027-07-09T19:00:00+05:30",
                ticketPrice: "600.00",
                availableSeats,
              },
            ],
          },
          { status: 200 },
        );
      }),
      http.post(`http://localhost:3000/api/events/${eventId}/book`, () => {
        availableSeats = 2;
        return HttpResponse.json(
          {
            error: {
              code: "INSUFFICIENT_SEATS",
              message: "Not enough seats are available.",
              details: [],
            },
          },
          { status: 409 },
        );
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={[`/events/${eventId}`]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await user.click(
      await screen.findByRole("button", { name: /book tickets/i }),
    );
    const qtyInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, "4");
    await user.click(screen.getByRole("button", { name: /confirm booking/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /not enough seats are available/i,
    );
    expect(screen.queryByText(/booking confirmed/i)).not.toBeInTheDocument();
    expect(await screen.findByText(/2 seats available/i)).toBeInTheDocument();
  });

  it("F4.05 rejects zero, negative, fractional, and over-limit quantities without submitting", async () => {
    const eventId = "33333333-3333-4333-8333-333333333333";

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
                id: eventId,
                eventCode: "DEMO-CHE-01",
                name: "The Paper Lighthouse",
                venue: "Windward Playhouse, Chennai",
                category: "theatre",
                startsAt: "2027-07-09T19:00:00+05:30",
                ticketPrice: "600.00",
                availableSeats: 4,
              },
            ],
          },
          { status: 200 },
        );
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={[`/events/${eventId}`]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await user.click(
      await screen.findByRole("button", { name: /book tickets/i }),
    );
    const qtyInput = screen.getByLabelText(/number of tickets/i);
    const confirmButton = screen.getByRole("button", {
      name: /confirm booking/i,
    });

    await user.clear(qtyInput);
    await user.type(qtyInput, "0");
    await user.click(confirmButton);
    expect(screen.getByRole("alert")).toHaveTextContent(/at least 1 ticket/i);

    await user.clear(qtyInput);
    await user.type(qtyInput, "-2");
    await user.click(confirmButton);
    expect(screen.getByRole("alert")).toHaveTextContent(/at least 1 ticket/i);

    await user.clear(qtyInput);
    await user.type(qtyInput, "1.5");
    await user.click(confirmButton);
    expect(screen.getByRole("alert")).toHaveTextContent(/whole number/i);

    await user.clear(qtyInput);
    await user.type(qtyInput, "5");
    await user.click(confirmButton);
    expect(screen.getByRole("alert")).toHaveTextContent(/only 4 seats/i);
  });

  it("F4.06 prevents duplicate booking requests on repeated clicks while pending", async () => {
    const eventId = "44444444-4444-4444-8444-444444444444";
    let bookRequests = 0;
    let releaseBooking!: () => void;
    const bookingGate = new Promise<void>((resolve) => {
      releaseBooking = resolve;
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
      http.get("http://localhost:3000/api/events", () => {
        return HttpResponse.json(
          {
            events: [
              {
                id: eventId,
                eventCode: "DEMO-MUM-01",
                name: "Harbour After Dark",
                venue: "Lantern Dock Hall, Mumbai",
                category: "concert",
                startsAt: "2027-06-05T19:30:00+05:30",
                ticketPrice: "850.00",
                availableSeats: 10,
              },
            ],
          },
          { status: 200 },
        );
      }),
      http.post(`http://localhost:3000/api/events/${eventId}/book`, async () => {
        bookRequests += 1;
        await bookingGate;
        return HttpResponse.json(
          {
            booking: {
              id: "bkg_99",
              userId: "usr_1",
              event: {
                id: eventId,
                name: "Harbour After Dark",
                startsAt: "2027-06-05T14:00:00.000Z",
              },
              tickets: 1,
              totalPrice: "850.00",
              bookedAt: "2027-01-01T10:00:00.000Z",
              status: "CONFIRMED",
            },
          },
          { status: 201 },
        );
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={[`/events/${eventId}`]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await user.click(
      await screen.findByRole("button", { name: /book tickets/i }),
    );
    const confirmButton = screen.getByRole("button", {
      name: /confirm booking/i,
    });
    await user.click(confirmButton);

    expect(confirmButton).toBeDisabled();
    await user.click(confirmButton);
    expect(bookRequests).toBe(1);

    releaseBooking();
    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
  });

  it("F4.07 retrieves fresh inventory and displays Sold out after booking all seats and returning via browser Back", async () => {
    function BrowserBackControl() {
      const navigate = useNavigate();
      return (
        <button type="button" onClick={() => navigate(-1)}>
          Browser Back
        </button>
      );
    }

    const eventId = "55555555-5555-4555-8555-555555555555";
    let availableSeats = 32;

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
                id: eventId,
                eventCode: "DEMO-MUM-02",
                name: "Noon On The Terrace",
                venue: "Wavelength Terrace, Mumbai",
                category: "concert",
                startsAt: "2027-08-01T12:00:00+05:30",
                ticketPrice: "500.00",
                availableSeats,
              },
            ],
          },
          { status: 200 },
        );
      }),
      http.get("http://localhost:3000/api/bookings/me", () => {
        return HttpResponse.json({ bookings: [] }, { status: 200 });
      }),
      http.post(`http://localhost:3000/api/events/${eventId}/book`, () => {
        availableSeats = 0;
        return HttpResponse.json(
          {
            booking: {
              id: "bkg_32",
              userId: "usr_1",
              event: {
                id: eventId,
                name: "Noon On The Terrace",
                startsAt: "2027-08-01T06:30:00.000Z",
              },
              tickets: 32,
              totalPrice: "16000.00",
              bookedAt: "2027-01-01T10:00:00.000Z",
              status: "CONFIRMED",
            },
          },
          { status: 201 },
        );
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
        <BrowserBackControl />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await user.click(await screen.findByRole("link", { name: /book tickets/i }));

    await user.click(
      await screen.findByRole("button", { name: /book tickets/i }),
    );
    const qtyInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, "32");
    await user.click(screen.getByRole("button", { name: /confirm booking/i }));

    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: /sold out/i }),
    ).toBeDisabled();

    await user.click(screen.getByRole("link", { name: /view my bookings/i }));
    expect(
      await screen.findByRole("heading", { name: "My Bookings" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Browser Back" }));

    expect(
      await screen.findByRole("button", { name: /sold out/i }),
    ).toBeDisabled();
  });

  it("F4.08 disables Confirm booking when a 409 conflict refreshes availability to zero", async () => {
    const eventId = "66666666-6666-4666-8666-666666666666";
    let availableSeats = 5;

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
                id: eventId,
                eventCode: "DEMO-MUM-02",
                name: "Noon On The Terrace",
                venue: "Wavelength Terrace, Mumbai",
                category: "concert",
                startsAt: "2027-08-01T12:00:00+05:30",
                ticketPrice: "500.00",
                availableSeats,
              },
            ],
          },
          { status: 200 },
        );
      }),
      http.get("http://localhost:3000/api/bookings/me", () => {
        return HttpResponse.json({ bookings: [] }, { status: 200 });
      }),
      http.post(`http://localhost:3000/api/events/${eventId}/book`, () => {
        availableSeats = 0;
        return HttpResponse.json(
          {
            error: {
              code: "INSUFFICIENT_SEATS",
              message: "Not enough seats are available.",
              details: [],
            },
          },
          { status: 409 },
        );
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={[`/events/${eventId}`]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await user.click(
      await screen.findByRole("button", { name: /book tickets/i }),
    );
    const qtyInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, "4");
    await user.click(screen.getByRole("button", { name: /confirm booking/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /not enough seats are available/i,
    );
    expect(
      await screen.findByText(/0 seats currently available/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /confirm booking/i }),
    ).toBeDisabled();
  });

  it("F9.05 displays saved description as plain text under About this event", async () => {
    const eventId = "66666666-6666-4666-8666-666666666666";

    server.use(
      http.post("http://localhost:3000/api/auth/login", () =>
        HttpResponse.json({
          accessToken: "jwt-token-1",
          user: { id: "usr_1", email: "sam@example.com", role: "USER" },
        }),
      ),
      http.get("http://localhost:3000/api/events", () =>
        HttpResponse.json({
          events: [
            {
              id: eventId,
              eventCode: "DESC-2027",
              name: "Storytelling Evening",
              venue: "City Hall, Pune",
              category: "theatre",
              description: "Doors open at 6 pm.\n<b>Bring ID</b>",
              startsAt: "2027-05-20T18:30:00.000Z",
              ticketPrice: "500.00",
              availableSeats: 20,
            },
          ],
        }),
      ),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={[`/events/${eventId}`]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("heading", { name: /about this event/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Doors open at 6 pm\./i)).toBeInTheDocument();
    expect(screen.getByText(/<b>Bring ID<\/b>/)).toBeInTheDocument();
    expect(document.querySelector("b")).toBeNull();
  });

  it("F9.06 omits About this event when an event has no description", async () => {
    const eventId = "77777777-7777-4777-8777-777777777777";

    server.use(
      http.post("http://localhost:3000/api/auth/login", () =>
        HttpResponse.json({
          accessToken: "jwt-token-1",
          user: { id: "usr_1", email: "sam@example.com", role: "USER" },
        }),
      ),
      http.get("http://localhost:3000/api/events", () =>
        HttpResponse.json({
          events: [
            {
              id: eventId,
              eventCode: "NODESC-2027",
              name: "Minimal Event",
              venue: "City Hall, Pune",
              category: "concert",
              description: null,
              startsAt: "2027-05-20T18:30:00.000Z",
              ticketPrice: "500.00",
              availableSeats: 20,
            },
          ],
        }),
      ),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={[`/events/${eventId}`]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("heading", { name: "Minimal Event" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: /about this event/i }),
    ).not.toBeInTheDocument();
  });
});

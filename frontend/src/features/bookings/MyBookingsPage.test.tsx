import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "../../app/App";
import { server } from "../../test/server";

describe("My Bookings page", () => {
  it("F5.01 fetches and displays confirmed and cancelled bookings with historical totals", async () => {
    let capturedAuth: string | null = null;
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
      http.get("http://localhost:3000/api/bookings/me", ({ request }) => {
        capturedAuth = request.headers.get("authorization");
        return HttpResponse.json(
          {
            bookings: [
              {
                id: "bkg_1",
                userId: "usr_1",
                event: {
                  id: "11111111-1111-4111-8111-111111111111",
                  name: "Harbour After Dark",
                  startsAt: "2027-06-05T14:00:00.000Z",
                },
                tickets: 2,
                totalPrice: "1700.00",
                bookedAt: "2027-01-10T09:00:00.000Z",
                status: "CONFIRMED",
              },
              {
                id: "bkg_2",
                userId: "usr_1",
                event: {
                  id: "22222222-2222-4222-8222-222222222222",
                  name: "The Borrowed Monsoon",
                  startsAt: "2027-06-12T12:30:00.000Z",
                },
                tickets: 3,
                totalPrice: "1350.00",
                bookedAt: "2027-01-05T11:15:00.000Z",
                status: "CANCELLED",
              },
            ],
          },
          { status: 200 },
        );
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/my-bookings"]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("heading", { name: "Harbour After Dark" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /back to events/i })).toHaveAttribute(
      "href",
      "/",
    );
    expect(screen.getByText(/bkg_1/)).toBeInTheDocument();
    expect(screen.getByText(/2 tickets/i)).toBeInTheDocument();
    expect(screen.getByText(/1,700\.00/)).toBeInTheDocument();
    expect(screen.getByText("CONFIRMED")).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: "The Borrowed Monsoon" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/bkg_2/)).toBeInTheDocument();
    expect(screen.getByText(/3 tickets/i)).toBeInTheDocument();
    expect(screen.getByText(/1,350\.00/)).toBeInTheDocument();
    expect(screen.getByText("CANCELLED")).toBeInTheDocument();
    expect(capturedAuth).toBe("Bearer jwt-token-1");
  });

  it("F5.02 disables cancellation for cancelled bookings and bookings whose event has started", async () => {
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
            bookings: [
              {
                id: "bkg_cancelled",
                userId: "usr_1",
                event: {
                  id: "11111111-1111-4111-8111-111111111111",
                  name: "Harbour After Dark",
                  startsAt: "2027-06-05T14:00:00.000Z",
                },
                tickets: 1,
                totalPrice: "850.00",
                bookedAt: "2027-01-10T09:00:00.000Z",
                status: "CANCELLED",
              },
              {
                id: "bkg_started",
                userId: "usr_1",
                event: {
                  id: "22222222-2222-4222-8222-222222222222",
                  name: "Past Keynote",
                  startsAt: "2020-01-01T10:00:00.000Z",
                },
                tickets: 2,
                totalPrice: "1000.00",
                bookedAt: "2019-12-15T10:00:00.000Z",
                status: "CONFIRMED",
              },
            ],
          },
          { status: 200 },
        );
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/my-bookings"]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("button", { name: "Cancelled" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Event started" }),
    ).toBeDisabled();
  });

  it("F5.03 confirms an eligible cancellation, calls API, and updates status while preserving historical total", async () => {
    const bookingId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    let cancelAuth: string | null = null;
    let cancelCalls = 0;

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
            bookings: [
              {
                id: bookingId,
                userId: "usr_1",
                event: {
                  id: "11111111-1111-4111-8111-111111111111",
                  name: "Harbour After Dark",
                  startsAt: "2027-06-05T14:00:00.000Z",
                },
                tickets: 2,
                totalPrice: "1700.00",
                bookedAt: "2027-01-10T09:00:00.000Z",
                status: cancelCalls > 0 ? "CANCELLED" : "CONFIRMED",
              },
            ],
          },
          { status: 200 },
        );
      }),
      http.post(
        `http://localhost:3000/api/bookings/${bookingId}/cancel`,
        ({ request }) => {
          cancelCalls += 1;
          cancelAuth = request.headers.get("authorization");
          return HttpResponse.json(
            {
              booking: {
                id: bookingId,
                userId: "usr_1",
                event: {
                  id: "11111111-1111-4111-8111-111111111111",
                  name: "Harbour After Dark",
                  startsAt: "2027-06-05T14:00:00.000Z",
                },
                tickets: 2,
                totalPrice: "1700.00",
                bookedAt: "2027-01-10T09:00:00.000Z",
                status: "CANCELLED",
              },
            },
            { status: 200 },
          );
        },
      ),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/my-bookings"]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await user.click(
      await screen.findByRole("button", { name: /cancel booking/i }),
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(/releases your reserved tickets/i);
    await user.click(
      screen.getByRole("button", { name: /confirm cancellation/i }),
    );

    expect(await screen.findByText("CANCELLED")).toBeInTheDocument();
    expect(screen.getByText(/1,700\.00/)).toBeInTheDocument();
    expect(screen.getByText(/2 tickets/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Cancelled" }),
    ).toBeDisabled();
    expect(cancelCalls).toBe(1);
    expect(cancelAuth).toBe("Bearer jwt-token-1");
  });

  it("F5.04 displays a useful empty state with a Browse events link when user has no bookings", async () => {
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
        return HttpResponse.json({ bookings: [] }, { status: 200 });
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/my-bookings"]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("heading", { name: "No bookings yet" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Browse events" }),
    ).toHaveAttribute("href", "/");
  });

  it("F5.05 displays conflict feedback and refreshes authoritative booking history on 409", async () => {
    const bookingId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    let isAlreadyCancelled = false;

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
            bookings: [
              {
                id: bookingId,
                userId: "usr_1",
                event: {
                  id: "11111111-1111-4111-8111-111111111111",
                  name: "Harbour After Dark",
                  startsAt: "2027-06-05T14:00:00.000Z",
                },
                tickets: 2,
                totalPrice: "1700.00",
                bookedAt: "2027-01-10T09:00:00.000Z",
                status: isAlreadyCancelled ? "CANCELLED" : "CONFIRMED",
              },
            ],
          },
          { status: 200 },
        );
      }),
      http.post(`http://localhost:3000/api/bookings/${bookingId}/cancel`, () => {
        isAlreadyCancelled = true;
        return HttpResponse.json(
          {
            error: {
              code: "BOOKING_ALREADY_CANCELLED",
              message: "This booking is already cancelled.",
              details: [],
            },
          },
          { status: 409 },
        );
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/my-bookings"]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await user.click(
      await screen.findByRole("button", { name: /cancel booking/i }),
    );
    await user.click(
      screen.getByRole("button", { name: /confirm cancellation/i }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /this booking is already cancelled/i,
    );
    expect(await screen.findByText("CANCELLED")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Cancelled" }),
    ).toBeDisabled();
  });

  it("F5.06 prevents duplicate cancellation requests while cancellation is pending", async () => {
    const bookingId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    let cancelCalls = 0;
    let releaseCancel!: () => void;
    const cancelGate = new Promise<void>((resolve) => {
      releaseCancel = resolve;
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
      http.get("http://localhost:3000/api/bookings/me", () => {
        return HttpResponse.json(
          {
            bookings: [
              {
                id: bookingId,
                userId: "usr_1",
                event: {
                  id: "11111111-1111-4111-8111-111111111111",
                  name: "Harbour After Dark",
                  startsAt: "2027-06-05T14:00:00.000Z",
                },
                tickets: 2,
                totalPrice: "1700.00",
                bookedAt: "2027-01-10T09:00:00.000Z",
                status: cancelCalls > 0 ? "CANCELLED" : "CONFIRMED",
              },
            ],
          },
          { status: 200 },
        );
      }),
      http.post(
        `http://localhost:3000/api/bookings/${bookingId}/cancel`,
        async () => {
          cancelCalls += 1;
          await cancelGate;
          return HttpResponse.json(
            {
              booking: {
                id: bookingId,
                userId: "usr_1",
                event: {
                  id: "11111111-1111-4111-8111-111111111111",
                  name: "Harbour After Dark",
                  startsAt: "2027-06-05T14:00:00.000Z",
                },
                tickets: 2,
                totalPrice: "1700.00",
                bookedAt: "2027-01-10T09:00:00.000Z",
                status: "CANCELLED",
              },
            },
            { status: 200 },
          );
        },
      ),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/my-bookings"]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await user.click(
      await screen.findByRole("button", { name: /cancel booking/i }),
    );
    const confirmButton = screen.getByRole("button", {
      name: /confirm cancellation/i,
    });
    await user.click(confirmButton);

    expect(confirmButton).toBeDisabled();
    await user.click(confirmButton);
    expect(cancelCalls).toBe(1);

    releaseCancel();
    expect(await screen.findByText("CANCELLED")).toBeInTheDocument();
  });
});

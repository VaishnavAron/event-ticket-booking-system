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

  it("F6.02 allows an authenticated admin to open the dashboard and view the event management list", async () => {
    let sawAdminHeader = false;

    server.use(
      http.post("http://localhost:3000/api/auth/login", () =>
        HttpResponse.json({
          accessToken: "admin-jwt",
          user: {
            id: "admin-1",
            email: "admin@example.com",
            role: "ADMIN",
          },
        }),
      ),
      http.get("http://localhost:3000/api/events", ({ request }) => {
        if (request.headers.get("authorization") === "Bearer admin-jwt") {
          sawAdminHeader = true;
        }
        return HttpResponse.json({
          events: [
            {
              id: "evt-1",
              eventCode: "JAZZ-2027",
              name: "Jazz Evening",
              venue: "City Hall, Pune",
              category: "concert",
              startsAt: "2027-02-20T13:30:00.000Z",
              ticketPrice: "750.00",
              availableSeats: 45,
            },
          ],
        });
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
        <LocationObserver />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "admin@example.com");
    await user.type(screen.getByLabelText(/password/i), "AdminPass123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    const adminLink = await screen.findByRole("link", { name: /^admin$/i });
    await user.click(adminLink);

    expect(
      await screen.findByRole("heading", { name: /admin dashboard/i }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("location-pathname")).toHaveTextContent("/admin");
    expect(await screen.findByText("Jazz Evening")).toBeInTheDocument();
    expect(screen.getByText("JAZZ-2027")).toBeInTheDocument();
    expect(screen.getByText("City Hall, Pune")).toBeInTheDocument();
    expect(screen.getByText(/45/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /create event/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /back to events/i }),
    ).toBeInTheDocument();
    expect(sawAdminHeader).toBe(true);
  });

  it("F6.03 creates a valid event, submits the normalized payload, and displays the server-created event", async () => {
    let submittedBody: Record<string, unknown> | null = null;
    const initialEvents: Array<{
      id: string;
      eventCode: string;
      name: string;
      venue: string;
      category: string;
      startsAt: string;
      ticketPrice: string;
      availableSeats: number;
    }> = [];

    server.use(
      http.post("http://localhost:3000/api/auth/login", () =>
        HttpResponse.json({
          accessToken: "admin-jwt",
          user: {
            id: "admin-1",
            email: "admin@example.com",
            role: "ADMIN",
          },
        }),
      ),
      http.get("http://localhost:3000/api/events", () =>
        HttpResponse.json({ events: initialEvents }),
      ),
      http.post("http://localhost:3000/api/events", async ({ request }) => {
        submittedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(
          {
            event: {
              id: "evt-new-1",
              eventCode: "INDIE-2027",
              name: "Indie Acoustic Night",
              venue: "Blue Frog, Mumbai",
              category: "concert",
              startsAt: "2027-06-15T14:00:00.000Z",
              ticketPrice: "500.00",
              availableSeats: 120,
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
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "admin@example.com");
    await user.type(screen.getByLabelText(/password/i), "AdminPass123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    await user.click(await screen.findByRole("link", { name: /^admin$/i }));

    await user.click(
      await screen.findByRole("button", { name: /create event/i }),
    );

    await user.type(screen.getByLabelText(/event code/i), " indie-2027 ");
    await user.type(
      screen.getByLabelText(/event name/i),
      "Indie Acoustic Night",
    );
    await user.type(screen.getByLabelText(/venue/i), "Blue Frog, Mumbai");
    await user.selectOptions(screen.getByLabelText(/^category$/i), "concert");
    await user.type(screen.getByLabelText(/starts at/i), "2027-06-15T19:30");
    await user.type(screen.getByLabelText(/ticket price/i), "500");
    await user.type(screen.getByLabelText(/available seats/i), "120");

    await user.click(screen.getByRole("button", { name: /save event/i }));

    expect(
      await screen.findByText("Indie Acoustic Night"),
    ).toBeInTheDocument();
    expect(screen.getByText("INDIE-2027")).toBeInTheDocument();
    expect(submittedBody).toMatchObject({
      eventCode: "INDIE-2027",
      name: "Indie Acoustic Night",
      venue: "Blue Frog, Mumbai",
      category: "concert",
      ticketPrice: "500.00",
      availableSeats: 120,
    });
    expect(typeof (submittedBody as Record<string, unknown> | null)?.startsAt).toBe(
      "string",
    );
    expect(
      Number.isNaN(
        Date.parse(
          String((submittedBody as Record<string, unknown> | null)?.startsAt),
        ),
      ),
    ).toBe(false);
  });

  it("F6.04 rejects invalid inputs without submitting and displays backend field-level validation errors", async () => {
    let postCount = 0;

    server.use(
      http.post("http://localhost:3000/api/auth/login", () =>
        HttpResponse.json({
          accessToken: "admin-jwt",
          user: {
            id: "admin-1",
            email: "admin@example.com",
            role: "ADMIN",
          },
        }),
      ),
      http.get("http://localhost:3000/api/events", () =>
        HttpResponse.json({ events: [] }),
      ),
      http.post("http://localhost:3000/api/events", () => {
        postCount += 1;
        return HttpResponse.json(
          {
            error: {
              code: "VALIDATION_ERROR",
              message: "Check the submitted fields.",
              details: [
                {
                  field: "ticketPrice",
                  message:
                    "Enter a nonnegative decimal price with two fractional digits.",
                },
              ],
            },
          },
          { status: 400 },
        );
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "admin@example.com");
    await user.type(screen.getByLabelText(/password/i), "AdminPass123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    await user.click(await screen.findByRole("link", { name: /^admin$/i }));
    await user.click(
      await screen.findByRole("button", { name: /create event/i }),
    );

    await user.type(screen.getByLabelText(/starts at/i), "2020-01-01T10:00");
    await user.type(screen.getByLabelText(/ticket price/i), "12.345");
    await user.type(screen.getByLabelText(/available seats/i), "-5");
    await user.click(screen.getByRole("button", { name: /save event/i }));

    expect(await screen.findByText(/event code is required/i)).toBeInTheDocument();
    expect(
      screen.getByText(/start date and time must be in the future/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/nonnegative decimal price with up to two fractional digits/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/available seats must be a whole number of 0 or more/i),
    ).toBeInTheDocument();
    expect(postCount).toBe(0);

    await user.type(screen.getByLabelText(/event code/i), "TEST-2027");
    await user.type(screen.getByLabelText(/event name/i), "Test Event");
    await user.type(screen.getByLabelText(/venue/i), "City Hall, Pune");
    await user.selectOptions(screen.getByLabelText(/^category$/i), "concert");
    await user.clear(screen.getByLabelText(/starts at/i));
    await user.type(screen.getByLabelText(/starts at/i), "2027-06-15T19:30");
    await user.clear(screen.getByLabelText(/ticket price/i));
    await user.type(screen.getByLabelText(/ticket price/i), "500.00");
    await user.clear(screen.getByLabelText(/available seats/i));
    await user.type(screen.getByLabelText(/available seats/i), "10");

    await user.click(screen.getByRole("button", { name: /save event/i }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      /Enter a nonnegative decimal price with two fractional digits\./i,
    );
    expect(
      screen.getByText(
        "Enter a nonnegative decimal price with two fractional digits.",
      ),
    ).toBeInTheDocument();
    expect(postCount).toBe(1);
  });

  it("F6.05 edits an existing event, omits availableSeats, and preserves inventory", async () => {
    let putBody: Record<string, unknown> | null = null;

    server.use(
      http.post("http://localhost:3000/api/auth/login", () =>
        HttpResponse.json({
          accessToken: "admin-jwt",
          user: {
            id: "admin-1",
            email: "admin@example.com",
            role: "ADMIN",
          },
        }),
      ),
      http.get("http://localhost:3000/api/events", () =>
        HttpResponse.json({
          events: [
            {
              id: "evt-1",
              eventCode: "JAZZ-2027",
              name: "Jazz Evening",
              venue: "City Hall, Pune",
              category: "concert",
              startsAt: "2027-02-20T13:30:00.000Z",
              ticketPrice: "750.00",
              availableSeats: 45,
            },
          ],
        }),
      ),
      http.put(
        "http://localhost:3000/api/events/evt-1",
        async ({ request }) => {
          putBody = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json({
            event: {
              id: "evt-1",
              eventCode: "JAZZ-2027",
              name: "Jazz Evening Deluxe",
              venue: "City Hall, Pune",
              category: "concert",
              startsAt: "2027-02-20T13:30:00.000Z",
              ticketPrice: "850.00",
              availableSeats: 45,
            },
          });
        },
      ),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "admin@example.com");
    await user.type(screen.getByLabelText(/password/i), "AdminPass123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    await user.click(await screen.findByRole("link", { name: /^admin$/i }));

    await user.click(await screen.findByRole("button", { name: /^edit$/i }));

    expect(
      screen.getByRole("heading", { name: /edit event/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText(/available seats/i),
    ).not.toBeInTheDocument();

    const nameInput = screen.getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, "Jazz Evening Deluxe");

    const priceInput = screen.getByLabelText(/ticket price/i);
    await user.clear(priceInput);
    await user.type(priceInput, "850");

    await user.click(screen.getByRole("button", { name: /save event/i }));

    expect(
      await screen.findByText("Jazz Evening Deluxe"),
    ).toBeInTheDocument();
    expect(screen.getByText("45")).toBeInTheDocument();
    expect(putBody).toMatchObject({
      eventCode: "JAZZ-2027",
      name: "Jazz Evening Deluxe",
      venue: "City Hall, Pune",
      category: "concert",
      ticketPrice: "850.00",
    });
    expect("availableSeats" in (putBody ?? {})).toBe(false);
    expect("id" in (putBody ?? {})).toBe(false);
  });

  it("F6.06 confirms event deletion, calls DELETE /api/events/:id, and removes the event on 204", async () => {
    let deleteCalled = false;

    server.use(
      http.post("http://localhost:3000/api/auth/login", () =>
        HttpResponse.json({
          accessToken: "admin-jwt",
          user: {
            id: "admin-1",
            email: "admin@example.com",
            role: "ADMIN",
          },
        }),
      ),
      http.get("http://localhost:3000/api/events", () =>
        HttpResponse.json({
          events: [
            {
              id: "evt-1",
              eventCode: "JAZZ-2027",
              name: "Jazz Evening",
              venue: "City Hall, Pune",
              category: "concert",
              startsAt: "2027-02-20T13:30:00.000Z",
              ticketPrice: "750.00",
              availableSeats: 45,
            },
          ],
        }),
      ),
      http.delete("http://localhost:3000/api/events/evt-1", () => {
        deleteCalled = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "admin@example.com");
    await user.type(screen.getByLabelText(/password/i), "AdminPass123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    await user.click(await screen.findByRole("link", { name: /^admin$/i }));

    await user.click(await screen.findByRole("button", { name: /^delete$/i }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /confirm delete/i }),
    );

    await waitFor(() => {
      expect(screen.queryByText("Jazz Evening")).not.toBeInTheDocument();
    });
    expect(deleteCalled).toBe(true);
  });

  it("F6.07 displays conflict feedback for duplicate event codes and deletion with existing bookings without corrupting the list", async () => {
    server.use(
      http.post("http://localhost:3000/api/auth/login", () =>
        HttpResponse.json({
          accessToken: "admin-jwt",
          user: {
            id: "admin-1",
            email: "admin@example.com",
            role: "ADMIN",
          },
        }),
      ),
      http.get("http://localhost:3000/api/events", () =>
        HttpResponse.json({
          events: [
            {
              id: "evt-1",
              eventCode: "JAZZ-2027",
              name: "Jazz Evening",
              venue: "City Hall, Pune",
              category: "concert",
              startsAt: "2027-02-20T13:30:00.000Z",
              ticketPrice: "750.00",
              availableSeats: 45,
            },
          ],
        }),
      ),
      http.post("http://localhost:3000/api/events", () =>
        HttpResponse.json(
          {
            error: {
              code: "EVENT_CODE_EXISTS",
              message: "An event with that code already exists.",
            },
          },
          { status: 409 },
        ),
      ),
      http.delete("http://localhost:3000/api/events/evt-1", () =>
        HttpResponse.json(
          {
            error: {
              code: "EVENT_HAS_BOOKINGS",
              message: "Events with booking history cannot be deleted.",
            },
          },
          { status: 409 },
        ),
      ),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "admin@example.com");
    await user.type(screen.getByLabelText(/password/i), "AdminPass123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    await user.click(await screen.findByRole("link", { name: /^admin$/i }));

    await user.click(
      await screen.findByRole("button", { name: /create event/i }),
    );
    await user.type(screen.getByLabelText(/event code/i), "JAZZ-2027");
    await user.type(screen.getByLabelText(/event name/i), "Duplicate Jazz");
    await user.type(screen.getByLabelText(/venue/i), "City Hall, Pune");
    await user.selectOptions(screen.getByLabelText(/^category$/i), "concert");
    await user.type(screen.getByLabelText(/starts at/i), "2027-06-15T19:30");
    await user.type(screen.getByLabelText(/ticket price/i), "750");
    await user.type(screen.getByLabelText(/available seats/i), "20");
    await user.click(screen.getByRole("button", { name: /save event/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /an event with that code already exists/i,
    );
    expect(screen.queryByText("Duplicate Jazz")).not.toBeInTheDocument();
    expect(screen.getByText("Jazz Evening")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^cancel$/i }));

    await user.click(screen.getByRole("button", { name: /^delete$/i }));
    await user.click(
      screen.getByRole("button", { name: /confirm delete/i }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /events with booking history cannot be deleted/i,
    );
    await user.click(screen.getByRole("button", { name: /^cancel$/i }));
    expect(screen.getByText("Jazz Evening")).toBeInTheDocument();
  }, 10000);

  it("F6.08 validates positive integer seat additions, submits POST /add-seats, and updates inventory", async () => {
    let addSeatsBody: Record<string, unknown> | null = null;
    let addSeatsCalls = 0;

    server.use(
      http.post("http://localhost:3000/api/auth/login", () =>
        HttpResponse.json({
          accessToken: "admin-jwt",
          user: {
            id: "admin-1",
            email: "admin@example.com",
            role: "ADMIN",
          },
        }),
      ),
      http.get("http://localhost:3000/api/events", () =>
        HttpResponse.json({
          events: [
            {
              id: "evt-1",
              eventCode: "JAZZ-2027",
              name: "Jazz Evening",
              venue: "City Hall, Pune",
              category: "concert",
              startsAt: "2027-02-20T13:30:00.000Z",
              ticketPrice: "750.00",
              availableSeats: 45,
            },
          ],
        }),
      ),
      http.post(
        "http://localhost:3000/api/events/evt-1/add-seats",
        async ({ request }) => {
          addSeatsCalls += 1;
          addSeatsBody = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json({
            event: {
              id: "evt-1",
              eventCode: "JAZZ-2027",
              name: "Jazz Evening",
              venue: "City Hall, Pune",
              category: "concert",
              startsAt: "2027-02-20T13:30:00.000Z",
              ticketPrice: "750.00",
              availableSeats: 95,
            },
          });
        },
      ),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "admin@example.com");
    await user.type(screen.getByLabelText(/password/i), "AdminPass123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    await user.click(await screen.findByRole("link", { name: /^admin$/i }));

    await user.click(
      await screen.findByRole("button", { name: /^add seats$/i }),
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();

    const seatsInput = screen.getByLabelText(/seats to add/i);
    await user.type(seatsInput, "0");
    await user.click(
      screen.getByRole("button", { name: /confirm seats/i }),
    );
    expect(
      await screen.findByText(/positive whole number/i),
    ).toBeInTheDocument();
    expect(addSeatsCalls).toBe(0);

    await user.clear(seatsInput);
    await user.type(seatsInput, "50");
    await user.click(
      screen.getByRole("button", { name: /confirm seats/i }),
    );

    expect(await screen.findByText("95")).toBeInTheDocument();
    expect(addSeatsCalls).toBe(1);
    expect(addSeatsBody).toEqual({ seats: 50 });
  });

  it("F7.01 provides category and city dropdowns with custom/other options, combines venue and city, and preserves them on edit", async () => {
    let createdBody: Record<string, unknown> | null = null;

    server.use(
      http.post("http://localhost:3000/api/auth/login", () =>
        HttpResponse.json({
          accessToken: "admin-jwt",
          user: {
            id: "admin-1",
            email: "admin@example.com",
            role: "ADMIN",
          },
        }),
      ),
      http.get("http://localhost:3000/api/events", () =>
        HttpResponse.json({
          events: [
            {
              id: "evt-1",
              eventCode: "JAZZ-2027",
              name: "Jazz Evening",
              venue: "City Hall, Pune",
              category: "concert",
              startsAt: "2027-02-20T13:30:00.000Z",
              ticketPrice: "750.00",
              availableSeats: 45,
            },
            {
              id: "evt-2",
              eventCode: "WORK-2027",
              name: "Pottery Workshop",
              venue: "Jaipur Lawn",
              category: "workshop",
              startsAt: "2027-03-10T10:00:00.000Z",
              ticketPrice: "400.00",
              availableSeats: 20,
            },
          ],
        }),
      ),
      http.post("http://localhost:3000/api/events", async ({ request }) => {
        createdBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(
          {
            event: {
              id: "evt-3",
              eventCode: "WORK-2028",
              name: "Design Sprint",
              venue: "Balgandharva Rangmandir, Pune",
              category: "workshop",
              startsAt: "2027-07-01T12:30:00.000Z",
              ticketPrice: "600.00",
              availableSeats: 30,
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
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "admin@example.com");
    await user.type(screen.getByLabelText(/password/i), "AdminPass123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    await user.click(await screen.findByRole("link", { name: /^admin$/i }));

    await user.click(
      await screen.findByRole("button", { name: /create event/i }),
    );

    const categorySelect = screen.getByLabelText(/^category$/i);
    expect(categorySelect.tagName).toBe("SELECT");
    await user.selectOptions(categorySelect, "__custom__");
    await user.type(screen.getByLabelText(/custom category/i), "workshop");

    const citySelect = screen.getByLabelText(/^city$/i);
    expect(citySelect.tagName).toBe("SELECT");
    await user.selectOptions(citySelect, "Pune");

    await user.type(screen.getByLabelText(/event code/i), "WORK-2028");
    await user.type(screen.getByLabelText(/event name/i), "Design Sprint");
    await user.type(
      screen.getByLabelText(/venue/i),
      "Balgandharva Rangmandir",
    );
    await user.type(screen.getByLabelText(/starts at/i), "2027-07-01T18:00");
    await user.type(screen.getByLabelText(/ticket price/i), "600");
    await user.type(screen.getByLabelText(/available seats/i), "30");
    await user.click(screen.getByRole("button", { name: /save event/i }));

    expect(await screen.findByText("Design Sprint")).toBeInTheDocument();
    expect(createdBody).toMatchObject({
      venue: "Balgandharva Rangmandir, Pune",
      category: "workshop",
    });

    const editButtons = screen.getAllByRole("button", { name: /^edit$/i });
    await user.click(editButtons[0]);
    expect(screen.getByLabelText(/^category$/i)).toHaveValue("concert");
    expect(screen.getByLabelText(/^city$/i)).toHaveValue("Pune");
    expect(screen.getByLabelText(/venue/i)).toHaveValue("City Hall");
    await user.click(screen.getByRole("button", { name: /^cancel$/i }));

    await user.click(editButtons[1]);
    expect(screen.getByLabelText(/^category$/i)).toHaveValue("__custom__");
    expect(screen.getByLabelText(/custom category/i)).toHaveValue("workshop");
    expect(screen.getByLabelText(/^city$/i)).toHaveValue("__other__");
    expect(screen.getByLabelText(/venue/i)).toHaveValue("Jaipur Lawn");
  }, 10000);

  it("F7.02 moves focus into admin dialogs on open and closes them on Escape", async () => {
    server.use(
      http.post("http://localhost:3000/api/auth/login", () =>
        HttpResponse.json({
          accessToken: "admin-jwt",
          user: {
            id: "admin-1",
            email: "admin@example.com",
            role: "ADMIN",
          },
        }),
      ),
      http.get("http://localhost:3000/api/events", () =>
        HttpResponse.json({
          events: [
            {
              id: "evt-1",
              eventCode: "JAZZ-2027",
              name: "Jazz Evening",
              venue: "City Hall, Pune",
              category: "concert",
              startsAt: "2027-02-20T13:30:00.000Z",
              ticketPrice: "750.00",
              availableSeats: 45,
            },
          ],
        }),
      ),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "admin@example.com");
    await user.type(screen.getByLabelText(/password/i), "AdminPass123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    await user.click(await screen.findByRole("link", { name: /^admin$/i }));

    await user.click(
      await screen.findByRole("button", { name: /create event/i }),
    );
    const createDialog = screen.getByRole("dialog");
    expect(createDialog.contains(document.activeElement)).toBe(true);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^add seats$/i }));
    const seatsDialog = screen.getByRole("dialog");
    expect(seatsDialog.contains(document.activeElement)).toBe(true);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^delete$/i }));
    const deleteDialog = screen.getByRole("dialog");
    expect(deleteDialog.contains(document.activeElement)).toBe(true);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("F9.01 creates, validates, edits, and clears optional event descriptions", async () => {
    let createdBody: Record<string, unknown> | null = null;
    let updatedBody: Record<string, unknown> | null = null;

    server.use(
      http.post("http://localhost:3000/api/auth/login", () =>
        HttpResponse.json({
          accessToken: "admin-jwt",
          user: {
            id: "admin-1",
            email: "admin@example.com",
            role: "ADMIN",
          },
        }),
      ),
      http.get("http://localhost:3000/api/events", () =>
        HttpResponse.json({
          events: [
            {
              id: "evt-1",
              eventCode: "JAZZ-2027",
              name: "Jazz Evening",
              venue: "City Hall, Pune",
              category: "concert",
              description: "Acoustic trio in the courtyard.",
              startsAt: "2027-02-20T13:30:00.000Z",
              ticketPrice: "750.00",
              availableSeats: 45,
            },
          ],
        }),
      ),
      http.post("http://localhost:3000/api/events", async ({ request }) => {
        createdBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(
          {
            event: {
              id: "evt-2",
              eventCode: "POETRY-2027",
              name: "Poetry Night",
              venue: "Studio 4, Mumbai",
              category: "theatre",
              description: "Doors open at 6 pm.\nLive readings.",
              startsAt: "2027-07-10T13:30:00.000Z",
              ticketPrice: "350.00",
              availableSeats: 60,
            },
          },
          { status: 201 },
        );
      }),
      http.put(
        "http://localhost:3000/api/events/evt-1",
        async ({ request }) => {
          updatedBody = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json({
            event: {
              id: "evt-1",
              eventCode: "JAZZ-2027",
              name: "Jazz Evening",
              venue: "City Hall, Pune",
              category: "concert",
              description: null,
              startsAt: "2027-02-20T13:30:00.000Z",
              ticketPrice: "750.00",
              availableSeats: 45,
            },
          });
        },
      ),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "admin@example.com");
    await user.type(screen.getByLabelText(/password/i), "AdminPass123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    await user.click(await screen.findByRole("link", { name: /^admin$/i }));

    await user.click(
      await screen.findByRole("button", { name: /create event/i }),
    );
    await user.type(screen.getByLabelText(/event code/i), "POETRY-2027");
    await user.type(screen.getByLabelText(/event name/i), "Poetry Night");
    await user.type(screen.getByLabelText(/venue/i), "Studio 4");
    await user.selectOptions(screen.getByLabelText(/^city$/i), "Mumbai");
    await user.selectOptions(screen.getByLabelText(/^category$/i), "theatre");
    await user.type(screen.getByLabelText(/starts at/i), "2027-07-10T19:00");
    await user.type(screen.getByLabelText(/ticket price/i), "350");
    await user.type(screen.getByLabelText(/available seats/i), "60");

    const descInput = screen.getByLabelText(/description/i);
    await user.type(descInput, "<b>Bold</b>");
    await user.click(screen.getByRole("button", { name: /save event/i }));
    expect(
      await screen.findByText(/description must be plain text/i),
    ).toBeInTheDocument();
    expect(createdBody).toBeNull();

    await user.clear(descInput);
    await user.type(descInput, "  Doors open at 6 pm.\nLive readings.  ");
    await user.click(screen.getByRole("button", { name: /save event/i }));
    expect(await screen.findByText("Poetry Night")).toBeInTheDocument();
    expect(createdBody).toMatchObject({
      description: "Doors open at 6 pm.\nLive readings.",
    });

    const editButtons = screen.getAllByRole("button", { name: /^edit$/i });
    await user.click(editButtons[0]);
    const editDescInput = screen.getByLabelText(/description/i);
    expect(editDescInput).toHaveValue("Acoustic trio in the courtyard.");
    await user.clear(editDescInput);
    await user.click(screen.getByRole("button", { name: /save event/i }));

    await waitFor(() => {
      expect(updatedBody).not.toBeNull();
    });
    expect(updatedBody).toMatchObject({
      description: null,
    });
  }, 10000);

  it("F9.04 counts Unicode code points rather than UTF-16 code units for the 2000-character description limit", async () => {
    let createdBody: Record<string, unknown> | null = null;

    server.use(
      http.post("http://localhost:3000/api/auth/login", () =>
        HttpResponse.json({
          accessToken: "admin-jwt",
          user: {
            id: "admin-1",
            email: "admin@example.com",
            role: "ADMIN",
          },
        }),
      ),
      http.get("http://localhost:3000/api/events", () =>
        HttpResponse.json({ events: [] }),
      ),
      http.post("http://localhost:3000/api/events", async ({ request }) => {
        createdBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(
          {
            event: {
              id: "evt-emoji",
              eventCode: "EMOJI-2027",
              name: "Emoji Fest",
              venue: "City Hall, Pune",
              category: "concert",
              description: createdBody.description,
              startsAt: "2027-07-10T13:30:00.000Z",
              ticketPrice: "100.00",
              availableSeats: 25,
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
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "admin@example.com");
    await user.type(screen.getByLabelText(/password/i), "AdminPass123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    await user.click(await screen.findByRole("link", { name: /^admin$/i }));
    await user.click(
      await screen.findByRole("button", { name: /create event/i }),
    );

    await user.type(screen.getByLabelText(/event code/i), "EMOJI-2027");
    await user.type(screen.getByLabelText(/event name/i), "Emoji Fest");
    await user.type(screen.getByLabelText(/venue/i), "City Hall");
    await user.selectOptions(screen.getByLabelText(/^city$/i), "Pune");
    await user.selectOptions(screen.getByLabelText(/^category$/i), "concert");
    await user.type(screen.getByLabelText(/starts at/i), "2027-07-10T19:00");
    await user.type(screen.getByLabelText(/ticket price/i), "100");
    await user.type(screen.getByLabelText(/available seats/i), "25");

    const descInput = screen.getByLabelText(/description/i);
    await user.click(descInput);
    await user.paste("🎵".repeat(2001));
    await user.click(screen.getByRole("button", { name: /save event/i }));

    expect(
      await screen.findByText(/description must be at most 2000 characters/i),
    ).toBeInTheDocument();
    expect(createdBody).toBeNull();

    await user.clear(descInput);
    await user.click(descInput);
    await user.paste("🎵".repeat(2000));
    await user.click(screen.getByRole("button", { name: /save event/i }));

    expect(await screen.findByText("Emoji Fest")).toBeInTheDocument();
    expect(
      Array.from(
        String(
          (createdBody as Record<string, unknown> | null)?.description ?? "",
        ),
      ).length,
    ).toBe(2000);
  });
});

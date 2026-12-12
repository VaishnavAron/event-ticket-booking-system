import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom";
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

  it("F3.02 sends combined category, location, date, and price filters and renders matching results", async () => {
    let lastParams: URLSearchParams | null = null;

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
      http.get("http://localhost:3000/api/events/search", ({ request }) => {
        lastParams = new URL(request.url).searchParams;
        return HttpResponse.json(
          {
            events: [
              {
                id: "evt_2",
                eventCode: "DEMO-MUM-02",
                name: "Noon On The Terrace",
                venue: "Wavelength Terrace, Mumbai",
                category: "concert",
                startsAt: "2027-08-01T12:00:00+05:30",
                ticketPrice: "500.00",
                availableSeats: 32,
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
      await screen.findByRole("heading", { name: "Upcoming events" }),
    ).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Location"), "Mumbai");
    await user.click(screen.getByRole("button", { name: /^concert$/i }));
    await user.click(screen.getByRole("button", { name: /^filters/i }));
    await user.type(screen.getByLabelText(/from date/i), "2027-08-01");
    await user.type(screen.getByLabelText(/to date/i), "2027-08-31");
    await user.type(screen.getByLabelText(/min price/i), "400");
    await user.type(screen.getByLabelText(/max price/i), "500.00");
    await user.click(screen.getByRole("button", { name: /apply filters/i }));

    expect(
      await screen.findByRole("heading", { name: "Noon On The Terrace" }),
    ).toBeInTheDocument();
    expect(lastParams).not.toBeNull();
    expect(lastParams!.get("venue")).toBe("Mumbai");
    expect(lastParams!.get("category")).toBe("concert");
    expect(lastParams!.get("startsFrom")).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(lastParams!.get("startsTo")).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(lastParams!.get("minPrice")).toBe("400.00");
    expect(lastParams!.get("maxPrice")).toBe("500.00");
  });

  it("F3.03 displays validation feedback for reversed price or date ranges without calling search API", async () => {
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
      await screen.findByRole("heading", { name: "Upcoming events" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^filters/i }));
    await user.type(screen.getByLabelText(/min price/i), "900");
    await user.type(screen.getByLabelText(/max price/i), "400");
    await user.click(screen.getByRole("button", { name: /apply filters/i }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      /minimum price cannot exceed maximum price/i,
    );

    await user.clear(screen.getByLabelText(/min price/i));
    await user.clear(screen.getByLabelText(/max price/i));
    await user.type(screen.getByLabelText(/from date/i), "2027-09-10");
    await user.type(screen.getByLabelText(/to date/i), "2027-08-01");
    await user.click(screen.getByRole("button", { name: /apply filters/i }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      /start date must be before or equal to end date/i,
    );
  });

  it("F3.04 resets all active filters and reloads the upcoming events list", async () => {
    let upcomingCalls = 0;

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
        upcomingCalls += 1;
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
      http.get("http://localhost:3000/api/events/search", () => {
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
    expect(upcomingCalls).toBe(1);

    await user.type(screen.getByLabelText(/search events/i), "Jazz");
    await user.click(screen.getByRole("button", { name: /^search$/i }));

    expect(
      await screen.findByRole("heading", { name: "Jazz & Blues Night" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^reset$/i }));

    expect(
      await screen.findByRole("heading", { name: "Harbour After Dark" }),
    ).toBeInTheDocument();
    expect(upcomingCalls).toBe(2);
    expect(screen.getByLabelText(/search events/i)).toHaveValue("");
  });

  it("normalizes integer and one-decimal price inputs to two fractional digits without precision loss", async () => {
    let lastParams: URLSearchParams | null = null;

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
      http.get("http://localhost:3000/api/events/search", ({ request }) => {
        lastParams = new URL(request.url).searchParams;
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
      await screen.findByRole("heading", { name: "Upcoming events" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^filters/i }));
    await user.type(screen.getByLabelText(/min price/i), "1");
    await user.type(
      screen.getByLabelText(/max price/i),
      "9007199254740993.5",
    );
    await user.click(screen.getByRole("button", { name: /apply filters/i }));

    expect(
      await screen.findByRole("heading", { name: "No matching events found" }),
    ).toBeInTheDocument();
    expect(lastParams!.get("minPrice")).toBe("1.00");
    expect(lastParams!.get("maxPrice")).toBe("9007199254740993.50");
  });

  it("rejects excess price precision, negative values, invalid formats, and exact large reversed ranges", async () => {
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
      await screen.findByRole("heading", { name: "Upcoming events" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^filters/i }));
    const minInput = screen.getByLabelText(/min price/i);
    const maxInput = screen.getByLabelText(/max price/i);
    const applyButton = screen.getByRole("button", { name: /apply filters/i });

    await user.type(minInput, "12.345");
    await user.click(applyButton);
    expect(screen.getByRole("alert")).toHaveTextContent(
      /nonnegative decimal price with at most two fractional digits/i,
    );

    await user.clear(minInput);
    await user.type(minInput, "-1.00");
    await user.click(applyButton);
    expect(screen.getByRole("alert")).toHaveTextContent(
      /nonnegative decimal price with at most two fractional digits/i,
    );

    await user.clear(minInput);
    await user.type(maxInput, "1e2");
    await user.click(applyButton);
    expect(screen.getByRole("alert")).toHaveTextContent(
      /nonnegative decimal price with at most two fractional digits/i,
    );

    await user.clear(maxInput);
    await user.type(minInput, "9007199254740993.02");
    await user.type(maxInput, "9007199254740993.01");
    await user.click(applyButton);
    expect(screen.getByRole("alert")).toHaveTextContent(
      /minimum price cannot exceed maximum price/i,
    );
  });

  it("validates URL-derived filters including invalid calendar dates before fetching", async () => {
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
      <MemoryRouter
        initialEntries={[
          { pathname: "/login", state: { from: "/?startsFrom=2027-02-30" } },
        ]}
      >
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByText(/enter a valid calendar date/i),
    ).toBeInTheDocument();
  });

  it("displays local calendar dates in date inputs when Today shortcut is selected", async () => {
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
      http.get("http://localhost:3000/api/events/search", () => {
        return HttpResponse.json({ events: [] }, { status: 200 });
      }),
    );

    const now = new Date();
    const expectedLocalToday = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");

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
      await screen.findByRole("heading", { name: "Upcoming events" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^today$/i }));

    expect(
      await screen.findByRole("heading", { name: "No matching events found" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^filters/i }));
    expect(screen.getByLabelText(/from date/i)).toHaveValue(expectedLocalToday);
    expect(screen.getByLabelText(/to date/i)).toHaveValue(expectedLocalToday);
  });

  it("displays backend field-level validation details when search returns 400", async () => {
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
      http.get("http://localhost:3000/api/events/search", () => {
        return HttpResponse.json(
          {
            error: {
              code: "VALIDATION_ERROR",
              message: "Check the submitted fields.",
              details: [
                {
                  field: "maxPrice",
                  message: "Maximum price must not be below the minimum price.",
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

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("heading", { name: "Upcoming events" }),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/search events/i), "Jazz");
    await user.click(screen.getByRole("button", { name: /^search$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /maximum price must not be below the minimum price/i,
    );
  });

  it("preserves browser back and forward history for search and location changes", async () => {
    function HistoryControls() {
      const navigate = useNavigate();
      const location = useLocation();
      return (
        <div>
          <span data-testid="location-search">{location.search}</span>
          <button type="button" onClick={() => navigate(-1)}>
            History Back
          </button>
          <button type="button" onClick={() => navigate(1)}>
            History Forward
          </button>
        </div>
      );
    }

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
      http.get("http://localhost:3000/api/events/search", () => {
        return HttpResponse.json({ events: [] }, { status: 200 });
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
        <HistoryControls />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), "sam@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("heading", { name: "Upcoming events" }),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/search events/i), "Jazz");
    await user.click(screen.getByRole("button", { name: /^search$/i }));
    expect(screen.getByTestId("location-search")).toHaveTextContent(
      /^\?name=Jazz$/,
    );

    await user.selectOptions(screen.getByLabelText("Location"), "Mumbai");
    expect(screen.getByTestId("location-search")).toHaveTextContent(
      /^\?name=Jazz&venue=Mumbai$/,
    );

    await user.click(screen.getByRole("button", { name: "History Back" }));
    expect(screen.getByTestId("location-search")).toHaveTextContent(
      /^\?name=Jazz$/,
    );

    await user.click(screen.getByRole("button", { name: "History Forward" }));
    expect(screen.getByTestId("location-search")).toHaveTextContent(
      /^\?name=Jazz&venue=Mumbai$/,
    );
  });

  it("toggles collapsible advanced filters and shows active filter count", async () => {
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
      http.get("http://localhost:3000/api/events/search", () => {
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
      await screen.findByRole("heading", { name: "Upcoming events" }),
    ).toBeInTheDocument();

    const filtersToggle = screen.getByRole("button", { name: /^filters/i });
    expect(filtersToggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByLabelText(/min price/i)).not.toBeInTheDocument();

    await user.click(filtersToggle);
    expect(filtersToggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByLabelText(/min price/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/min price/i), "100");
    await user.click(screen.getByRole("button", { name: /apply filters/i }));

    expect(
      await screen.findByRole("button", { name: /^filters.*1/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^filters.*1/i }));
    expect(screen.queryByLabelText(/min price/i)).not.toBeInTheDocument();
  });
});

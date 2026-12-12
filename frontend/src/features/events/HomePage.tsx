import { CalendarDays, MapPin, Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ApiError } from "../../lib/api-client";
import { useAuth } from "../auth/AuthContext";
import { EventCard } from "./EventCard";
import { fetchUpcomingEvents } from "./events.api";
import { EVENT_CATEGORIES, SEED_CITIES } from "./events.constants";
import type { EventItem } from "./events.types";

function GuestDiscoveryView() {
  return (
    <div className="space-y-10">
      <section className="rounded-3xl border border-orange-100 bg-gradient-to-br from-orange-50 via-white to-rose-50 px-6 py-10 sm:px-10 sm:py-12">
        <div className="max-w-2xl space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-700">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Live events across India
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight text-neutral-900 sm:text-4xl">
            Discover your next{" "}
            <span className="text-orange-600">live experience</span>
          </h1>
          <p className="text-base text-neutral-600">
            Browse concerts, theatre, conferences, and sports fixtures. Sign in
            to view live upcoming schedules, seat availability, and book
            tickets.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/login"
              className="rounded-lg bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-700"
            >
              Sign in to explore events
            </Link>
            <Link
              to="/register"
              className="rounded-lg border border-neutral-300 bg-white px-5 py-2.5 text-sm font-semibold text-neutral-800 transition hover:bg-neutral-50"
            >
              Create account
            </Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="guest-categories-heading" className="space-y-3">
        <h2
          id="guest-categories-heading"
          className="text-lg font-semibold text-neutral-900"
        >
          Popular categories
        </h2>
        <div className="flex flex-wrap gap-2.5">
          {EVENT_CATEGORIES.map((category) => (
            <span
              key={category}
              className="rounded-full border border-neutral-200 bg-white px-4 py-1.5 text-sm font-medium capitalize text-neutral-700"
            >
              {category}
            </span>
          ))}
        </div>
      </section>

      <section aria-labelledby="guest-cities-heading" className="space-y-3">
        <h2
          id="guest-cities-heading"
          className="text-lg font-semibold text-neutral-900"
        >
          Top cities
        </h2>
        <div className="flex flex-wrap gap-2.5">
          {SEED_CITIES.map((city) => (
            <span
              key={city}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-4 py-1.5 text-sm text-neutral-700"
            >
              <MapPin className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
              {city}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}

export function HomePage() {
  const { isAuthenticated, accessToken, clearSession } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadEvents = useCallback(async () => {
    if (!accessToken) {
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const response = await fetchUpcomingEvents(accessToken, clearSession);
      setEvents(response.events);
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Unable to load upcoming events. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [accessToken, clearSession]);

  useEffect(() => {
    if (isAuthenticated && accessToken) {
      void loadEvents();
    }
  }, [isAuthenticated, accessToken, loadEvents]);

  if (!isAuthenticated) {
    return <GuestDiscoveryView />;
  }

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-orange-100 bg-gradient-to-r from-orange-50 via-white to-rose-50 px-6 py-6">
        <h1 className="text-2xl font-bold text-neutral-900 sm:text-3xl">
          Upcoming events
        </h1>
        <p className="mt-1 text-sm text-neutral-600">
          Explore live concerts, theatre, conferences, and sports fixtures.
        </p>
      </section>

      {isLoading ? (
        <div
          aria-busy="true"
          aria-label="Loading upcoming events"
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-72 animate-pulse rounded-2xl border border-neutral-200 bg-white"
            />
          ))}
        </div>
      ) : errorMessage ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800"
        >
          <p>{errorMessage}</p>
          <button
            type="button"
            onClick={() => void loadEvents()}
            className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      ) : events.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-neutral-200 bg-white px-6 py-12 text-center">
          <CalendarDays
            className="h-10 w-10 text-orange-500"
            aria-hidden="true"
          />
          <h2 className="mt-3 text-lg font-semibold text-neutral-900">
            No upcoming events right now
          </h2>
          <p className="mt-1 max-w-md text-sm text-neutral-600">
            There are no scheduled upcoming events available at the moment.
            Check back soon for new announcements.
          </p>
        </div>
      ) : (
        <section
          aria-label="Upcoming events"
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {events.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </section>
      )}
    </div>
  );
}

import { CalendarDays, MapPin, SlidersHorizontal, Sparkles } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ApiError } from "../../lib/api-client";
import { useAuth } from "../auth/AuthContext";
import { EventCard } from "./EventCard";
import { fetchUpcomingEvents, searchEvents } from "./events.api";
import { EVENT_CATEGORIES, SEED_CITIES } from "./events.constants";
import {
  buildUrlSearchParams,
  EMPTY_EVENT_FILTERS,
  getThisWeekendBounds,
  getTodayBounds,
  hasActiveFilters,
  parseFiltersFromSearchParams,
  validateFilterRanges,
  type DatePreset,
  type EventSearchFilters,
} from "./events.filters";
import type { EventItem } from "./events.types";

function GuestDiscoveryView({
  onSelectCategory,
  onSelectCity,
  activeCategory,
  activeVenue,
}: {
  onSelectCategory: (category: string) => void;
  onSelectCity: (city: string) => void;
  activeCategory: string;
  activeVenue: string;
}) {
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
            <button
              key={category}
              type="button"
              onClick={() => onSelectCategory(category)}
              aria-pressed={activeCategory === category}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium capitalize transition ${
                activeCategory === category
                  ? "border-orange-600 bg-orange-50 text-orange-700"
                  : "border-neutral-200 bg-white text-neutral-700 hover:border-orange-300"
              }`}
            >
              {category}
            </button>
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
            <button
              key={city}
              type="button"
              onClick={() => onSelectCity(city)}
              aria-pressed={activeVenue === city}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm transition ${
                activeVenue === city
                  ? "border-rose-600 bg-rose-50 text-rose-700"
                  : "border-neutral-200 bg-white text-neutral-700 hover:border-rose-300"
              }`}
            >
              <MapPin className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
              {city}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

export function HomePage() {
  const { isAuthenticated, accessToken, clearSession } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchParamsKey = searchParams.toString();
  const { filters, datePreset } = useMemo(
    () => parseFiltersFromSearchParams(new URLSearchParams(searchParamsKey)),
    [searchParamsKey],
  );

  const [draftFilters, setDraftFilters] = useState<EventSearchFilters>(filters);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setDraftFilters(filters);
  }, [
    filters.name,
    filters.venue,
    filters.category,
    filters.startsFrom,
    filters.startsTo,
    filters.minPrice,
    filters.maxPrice,
  ]);

  const applyParams = useCallback(
    (nextFilters: EventSearchFilters, nextPreset: DatePreset) => {
      setSearchParams(buildUrlSearchParams(nextFilters, nextPreset));
    },
    [setSearchParams],
  );

  const loadEvents = useCallback(async () => {
    if (!accessToken) {
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const response = hasActiveFilters(filters)
        ? await searchEvents(filters, accessToken, clearSession)
        : await fetchUpcomingEvents(accessToken, clearSession);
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
  }, [accessToken, clearSession, filters]);

  useEffect(() => {
    if (isAuthenticated && accessToken) {
      void loadEvents();
    }
  }, [isAuthenticated, accessToken, loadEvents]);

  function handleCategoryClick(category: string) {
    setValidationError(null);
    const nextCategory = filters.category === category ? "" : category;
    applyParams({ ...filters, category: nextCategory }, datePreset);
  }

  function handleCityClick(city: string) {
    setValidationError(null);
    const nextVenue = filters.venue === city ? "" : city;
    applyParams({ ...filters, venue: nextVenue }, datePreset);
  }

  function handleDateShortcut(preset: "all" | "today" | "weekend") {
    setValidationError(null);
    if (preset === "all") {
      applyParams({ ...filters, startsFrom: "", startsTo: "" }, "all");
      return;
    }
    const bounds =
      preset === "today" ? getTodayBounds() : getThisWeekendBounds();
    applyParams(
      { ...filters, startsFrom: bounds.startsFrom, startsTo: bounds.startsTo },
      preset,
    );
  }

  function handleApplyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const merged: EventSearchFilters = {
      ...draftFilters,
      name: filters.name,
    };
    const error = validateFilterRanges(merged);
    if (error) {
      setValidationError(error);
      return;
    }
    setValidationError(null);
    const nextPreset: DatePreset =
      merged.startsFrom || merged.startsTo ? "custom" : "all";
    applyParams(merged, nextPreset);
  }

  function handleResetFilters() {
    setValidationError(null);
    setDraftFilters(EMPTY_EVENT_FILTERS);
    setSearchParams(new URLSearchParams());
  }

  if (!isAuthenticated) {
    return (
      <GuestDiscoveryView
        onSelectCategory={handleCategoryClick}
        onSelectCity={handleCityClick}
        activeCategory={filters.category}
        activeVenue={filters.venue}
      />
    );
  }

  const filtered = hasActiveFilters(filters);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-orange-100 bg-gradient-to-r from-orange-50 via-white to-rose-50 px-6 py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-neutral-900 sm:text-3xl">
              {filtered ? "Matching events" : "Upcoming events"}
            </h1>
            <p className="mt-1 text-sm text-neutral-600">
              Explore live concerts, theatre, conferences, and sports fixtures.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowMobileFilters((prev) => !prev)}
            aria-expanded={showMobileFilters}
            className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 md:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            Filters
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleDateShortcut("all")}
            aria-pressed={datePreset === "all"}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
              datePreset === "all"
                ? "bg-orange-600 text-white"
                : "bg-white text-neutral-700 hover:bg-orange-100"
            }`}
          >
            All upcoming
          </button>
          <button
            type="button"
            onClick={() => handleDateShortcut("today")}
            aria-pressed={datePreset === "today"}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
              datePreset === "today"
                ? "bg-orange-600 text-white"
                : "bg-white text-neutral-700 hover:bg-orange-100"
            }`}
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => handleDateShortcut("weekend")}
            aria-pressed={datePreset === "weekend"}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
              datePreset === "weekend"
                ? "bg-orange-600 text-white"
                : "bg-white text-neutral-700 hover:bg-orange-100"
            }`}
          >
            This weekend
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCategoryClick("")}
            aria-pressed={filters.category === ""}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
              filters.category === ""
                ? "border-neutral-900 bg-neutral-900 text-white"
                : "border-neutral-300 bg-white text-neutral-700 hover:border-neutral-400"
            }`}
          >
            All categories
          </button>
          {EVENT_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => handleCategoryClick(category)}
              aria-pressed={filters.category === category}
              className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize transition ${
                filters.category === category
                  ? "border-neutral-900 bg-neutral-900 text-white"
                  : "border-neutral-300 bg-white text-neutral-700 hover:border-neutral-400"
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </section>

      <form
        onSubmit={handleApplyFilters}
        aria-label="Event filters"
        className={`${
          showMobileFilters ? "block" : "hidden"
        } rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs md:block`}
        noValidate
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label
              htmlFor="filter-venue"
              className="block text-xs font-medium text-neutral-700"
            >
              Venue or city
            </label>
            <input
              id="filter-venue"
              type="text"
              placeholder="e.g. Mumbai or Hall"
              value={draftFilters.venue}
              onChange={(event) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  venue: event.target.value,
                }))
              }
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm text-neutral-900 focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="filter-starts-from"
              className="block text-xs font-medium text-neutral-700"
            >
              From date
            </label>
            <input
              id="filter-starts-from"
              type="date"
              value={
                draftFilters.startsFrom.includes("T")
                  ? draftFilters.startsFrom.slice(0, 10)
                  : draftFilters.startsFrom
              }
              onChange={(event) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  startsFrom: event.target.value,
                }))
              }
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm text-neutral-900 focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="filter-starts-to"
              className="block text-xs font-medium text-neutral-700"
            >
              To date
            </label>
            <input
              id="filter-starts-to"
              type="date"
              value={
                draftFilters.startsTo.includes("T")
                  ? draftFilters.startsTo.slice(0, 10)
                  : draftFilters.startsTo
              }
              onChange={(event) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  startsTo: event.target.value,
                }))
              }
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm text-neutral-900 focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="filter-min-price"
              className="block text-xs font-medium text-neutral-700"
            >
              Min price (₹)
            </label>
            <input
              id="filter-min-price"
              type="number"
              min="0"
              step="0.01"
              value={draftFilters.minPrice}
              onChange={(event) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  minPrice: event.target.value,
                }))
              }
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm text-neutral-900 focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="filter-max-price"
              className="block text-xs font-medium text-neutral-700"
            >
              Max price (₹)
            </label>
            <input
              id="filter-max-price"
              type="number"
              min="0"
              step="0.01"
              value={draftFilters.maxPrice}
              onChange={(event) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  maxPrice: event.target.value,
                }))
              }
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm text-neutral-900 focus:border-orange-500 focus:outline-none"
            />
          </div>
        </div>

        {validationError ? (
          <p role="alert" className="mt-3 text-sm font-medium text-rose-600">
            {validationError}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleResetFilters}
            className="rounded-lg border border-neutral-300 px-4 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
          >
            Reset
          </button>
          <button
            type="submit"
            className="rounded-lg bg-neutral-900 px-4 py-1.5 text-sm font-semibold text-white hover:bg-neutral-800"
          >
            Apply filters
          </button>
        </div>
      </form>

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
            {filtered
              ? "No matching events found"
              : "No upcoming events right now"}
          </h2>
          <p className="mt-1 max-w-md text-sm text-neutral-600">
            {filtered
              ? "Try adjusting your search keywords, city, date range, or price bounds."
              : "There are no scheduled upcoming events available at the moment. Check back soon for new announcements."}
          </p>
          {filtered ? (
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-4 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
            >
              Reset filters
            </button>
          ) : null}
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

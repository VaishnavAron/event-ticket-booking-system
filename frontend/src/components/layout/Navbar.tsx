import { MapPin, Search, Ticket } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../features/auth/AuthContext";
import { SEED_CITIES } from "../../features/events/events.constants";
import {
  buildUrlSearchParams,
  parseFiltersFromSearchParams,
} from "../../features/events/events.filters";

export function Navbar() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated, user, logout } = useAuth();
  const { filters, datePreset } = parseFiltersFromSearchParams(searchParams);

  const [nameInput, setNameInput] = useState(filters.name);
  const [cityInput, setCityInput] = useState(() =>
    SEED_CITIES.includes(filters.venue as (typeof SEED_CITIES)[number])
      ? filters.venue
      : "",
  );

  useEffect(() => {
    setNameInput(filters.name);
    setCityInput(
      SEED_CITIES.includes(filters.venue as (typeof SEED_CITIES)[number])
        ? filters.venue
        : "",
    );
  }, [filters.name, filters.venue]);

  function handleLogout() {
    logout();
    navigate("/", { replace: true });
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextFilters = {
      ...filters,
      name: nameInput,
      venue: cityInput || filters.venue,
    };
    const nextParams = buildUrlSearchParams(nextFilters, datePreset);
    const query = nextParams.toString();
    navigate(query ? `/?${query}` : "/");
  }

  function handleCityChange(nextCity: string) {
    setCityInput(nextCity);
    const nextFilters = {
      ...filters,
      name: nameInput,
      venue: nextCity,
    };
    const nextParams = buildUrlSearchParams(nextFilters, datePreset);
    const query = nextParams.toString();
    navigate(query ? `/?${query}` : "/");
  }

  return (
    <header className="border-b border-neutral-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-lg font-bold text-orange-600"
          >
            <Ticket className="h-5 w-5" aria-hidden="true" />
            <span>EventManager</span>
          </Link>

          <nav aria-label="Primary" className="flex flex-wrap items-center gap-4">
            {isAuthenticated && user?.role === "ADMIN" && (
              <Link
                to="/admin"
                className="text-sm font-medium text-neutral-700 hover:text-orange-600"
              >
                Admin
              </Link>
            )}
            <Link
              to="/my-bookings"
              className="text-sm font-medium text-neutral-700 hover:text-orange-600"
            >
              My Bookings
            </Link>
            {isAuthenticated && user ? (
              <>
                <span className="text-sm text-neutral-600">{user.email}</span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
                >
                  Log out
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="rounded-lg bg-orange-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-orange-700"
              >
                Sign in
              </Link>
            )}
          </nav>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          role="search"
          aria-label="Event search"
          className="mt-3 flex flex-col gap-2 border-t border-neutral-100 pt-3 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search events"
              placeholder="Search events by name..."
              value={nameInput}
              onChange={(event) => setNameInput(event.target.value)}
              className="w-full rounded-lg border border-neutral-300 bg-neutral-50 py-2 pr-3 pl-9 text-sm text-neutral-900 focus:border-orange-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="relative sm:w-48">
            <MapPin
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-rose-500"
              aria-hidden="true"
            />
            <select
              aria-label="Location"
              value={cityInput}
              onChange={(event) => handleCityChange(event.target.value)}
              className="w-full rounded-lg border border-neutral-300 bg-neutral-50 py-2 pr-3 pl-9 text-sm text-neutral-900 focus:border-orange-500 focus:bg-white focus:outline-none"
            >
              <option value="">All locations</option>
              {SEED_CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
          >
            Search
          </button>
        </form>
      </div>
    </header>
  );
}

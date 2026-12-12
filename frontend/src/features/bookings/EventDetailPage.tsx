import { ArrowLeft, Calendar, MapPin, Tag, Ticket } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ApiError, formatApiErrorMessage } from "../../lib/api-client";
import {
  formatEventDate,
  formatInrPrice,
  isEventStarted,
} from "../../lib/formatters";
import { useAuth } from "../auth/AuthContext";
import { fetchUpcomingEvents } from "../events/events.api";
import {
  FALLBACK_EVENT_IMAGE,
  getCategoryImagePath,
} from "../events/events.constants";
import type { EventItem } from "../events/events.types";

interface EventDetailLocationState {
  event?: EventItem;
}

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const state = (location.state ?? null) as EventDetailLocationState | null;
  const initialEvent =
    state?.event && state.event.id === id ? state.event : null;

  const { accessToken, clearSession } = useAuth();
  const [event, setEvent] = useState<EventItem | null>(initialEvent);
  const [imageSrc, setImageSrc] = useState(() =>
    initialEvent ? getCategoryImagePath(initialEvent.category) : FALLBACK_EVENT_IMAGE,
  );
  const [isLoading, setIsLoading] = useState(!initialEvent);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadEvent = useCallback(async () => {
    if (!accessToken || !id) {
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const response = await fetchUpcomingEvents(accessToken, clearSession);
      const found = response.events.find((item) => item.id === id) ?? null;
      setEvent(found);
      if (found) {
        setImageSrc(getCategoryImagePath(found.category));
      }
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(formatApiErrorMessage(error));
      } else {
        setErrorMessage("Unable to load event details. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [accessToken, clearSession, id]);

  useEffect(() => {
    if (!initialEvent) {
      void loadEvent();
    }
  }, [initialEvent, loadEvent]);

  if (isLoading) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading event details"
        className="h-80 animate-pulse rounded-3xl border border-neutral-200 bg-white"
      />
    );
  }

  if (errorMessage) {
    return (
      <div
        role="alert"
        className="flex flex-col items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800"
      >
        <p>{errorMessage}</p>
        <button
          type="button"
          onClick={() => void loadEvent()}
          className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!event) {
    return (
      <section className="rounded-2xl border border-neutral-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-neutral-900">
          Event unavailable
        </h1>
        <p className="mt-2 text-sm text-neutral-600">
          This event may have already started or is no longer listed.
        </p>
        <Link
          to="/"
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to upcoming events
        </Link>
      </section>
    );
  }

  const started = isEventStarted(event.startsAt);
  const soldOut = event.availableSeats <= 0;
  const unavailable = started || soldOut;

  const availabilityLabel = started
    ? "Event started"
    : soldOut
      ? "Sold out"
      : `${event.availableSeats} ${event.availableSeats === 1 ? "seat" : "seats"} available`;

  const actionLabel = started
    ? "Event started"
    : soldOut
      ? "Sold out"
      : "Book tickets";

  return (
    <div className="space-y-6 pb-20 sm:pb-6">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 hover:text-orange-600"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to events
        </Link>
      </div>

      <section className="overflow-hidden rounded-3xl bg-neutral-900 text-white shadow-lg">
        <div className="grid gap-6 p-6 md:grid-cols-12 md:p-8">
          <div className="md:col-span-5">
            <div className="aspect-video overflow-hidden rounded-2xl bg-neutral-800 md:aspect-[4/3]">
              <img
                src={imageSrc}
                alt={`${event.name} (${event.category})`}
                onError={() => {
                  if (imageSrc !== FALLBACK_EVENT_IMAGE) {
                    setImageSrc(FALLBACK_EVENT_IMAGE);
                  }
                }}
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <div className="flex flex-col justify-between gap-6 md:col-span-7">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold capitalize text-white">
                  <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                  {event.category}
                </span>
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-neutral-200">
                  {event.eventCode}
                </span>
              </div>

              <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">
                {event.name}
              </h1>

              <dl className="space-y-2 pt-2 text-sm text-neutral-200">
                <div className="flex items-center gap-2.5">
                  <dt className="sr-only">Date and time</dt>
                  <Calendar
                    className="h-4 w-4 shrink-0 text-orange-400"
                    aria-hidden="true"
                  />
                  <dd>{formatEventDate(event.startsAt)}</dd>
                </div>
                <div className="flex items-center gap-2.5">
                  <dt className="sr-only">Venue</dt>
                  <MapPin
                    className="h-4 w-4 shrink-0 text-rose-400"
                    aria-hidden="true"
                  />
                  <dd>{event.venue}</dd>
                </div>
                <div className="flex items-center gap-2.5">
                  <dt className="sr-only">Availability</dt>
                  <Ticket
                    className="h-4 w-4 shrink-0 text-emerald-400"
                    aria-hidden="true"
                  />
                  <dd
                    className={
                      unavailable
                        ? "font-semibold text-rose-300"
                        : "font-semibold text-emerald-300"
                    }
                  >
                    {availabilityLabel}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between border-t border-neutral-200 bg-white px-4 py-3 text-neutral-900 shadow-lg sm:static sm:rounded-2xl sm:border-t-0 sm:bg-white/10 sm:px-5 sm:py-4 sm:text-white sm:shadow-none">
              <div>
                <p className="text-xs uppercase tracking-wide text-neutral-500 sm:text-neutral-300">
                  Ticket price
                </p>
                <p className="text-lg font-bold sm:text-2xl">
                  {formatInrPrice(event.ticketPrice)}
                </p>
              </div>
              <button
                type="button"
                disabled={unavailable}
                className={
                  unavailable
                    ? "cursor-not-allowed rounded-xl bg-neutral-200 px-5 py-2.5 text-sm font-semibold text-neutral-500 sm:bg-neutral-700 sm:px-6 sm:py-3 sm:text-neutral-400"
                    : "rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-500 sm:px-6 sm:py-3"
                }
              >
                {actionLabel}
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

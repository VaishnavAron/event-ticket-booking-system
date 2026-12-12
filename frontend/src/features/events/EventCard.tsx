import { Calendar, MapPin, Ticket } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  formatEventDate,
  formatInrPrice,
  isEventStarted,
} from "../../lib/formatters";
import {
  FALLBACK_EVENT_IMAGE,
  getCategoryImagePath,
} from "./events.constants";
import type { EventItem } from "./events.types";

interface EventCardProps {
  event: EventItem;
}

export function EventCard({ event }: EventCardProps) {
  const [imageSrc, setImageSrc] = useState(() =>
    getCategoryImagePath(event.category),
  );
  const started = isEventStarted(event.startsAt);
  const soldOut = event.availableSeats <= 0;
  const unavailable = started || soldOut;

  const availabilityLabel = started
    ? "Event started"
    : soldOut
      ? "Sold out"
      : `${event.availableSeats} ${event.availableSeats === 1 ? "seat" : "seats"} left`;

  const disabledLabel = started ? "Event started" : "Sold out";

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xs transition hover:shadow-md">
      <div className="relative aspect-video w-full overflow-hidden bg-neutral-100">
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
        <span className="absolute top-3 left-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold capitalize text-neutral-800 shadow-xs">
          {event.category}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-lg font-semibold leading-snug text-neutral-900">
          {event.name}
        </h3>

        <dl className="mt-3 space-y-1.5 text-sm text-neutral-600">
          <div className="flex items-center gap-2">
            <dt className="sr-only">Date</dt>
            <Calendar className="h-4 w-4 shrink-0 text-orange-600" aria-hidden="true" />
            <dd>{formatEventDate(event.startsAt)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="sr-only">Venue</dt>
            <MapPin className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <dd>{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="sr-only">Availability</dt>
            <Ticket className="h-4 w-4 shrink-0 text-neutral-500" aria-hidden="true" />
            <dd
              className={
                unavailable
                  ? "font-medium text-rose-600"
                  : "font-medium text-emerald-700"
              }
            >
              {availabilityLabel}
            </dd>
          </div>
        </dl>

        <div className="mt-auto flex items-center justify-between border-t border-neutral-100 pt-4">
          <span className="text-base font-bold text-neutral-900">
            {formatInrPrice(event.ticketPrice)}
          </span>

          {unavailable ? (
            <button
              type="button"
              disabled
              className="cursor-not-allowed rounded-lg bg-neutral-200 px-4 py-2 text-sm font-semibold text-neutral-500"
            >
              {disabledLabel}
            </button>
          ) : (
            <Link
              to={`/events/${event.id}`}
              state={{ event }}
              className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
            >
              Book tickets
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

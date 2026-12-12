import { ArrowLeft, Calendar, Clock, Ticket } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ApiError, formatApiErrorMessage } from "../../lib/api-client";
import {
  formatEventDate,
  formatInrPrice,
  isEventStarted,
} from "../../lib/formatters";
import { useAuth } from "../auth/AuthContext";
import { cancelBooking, fetchMyBookings } from "./bookings.api";
import type { BookingResource } from "./bookings.types";
import { CancelBookingDialog } from "./CancelBookingDialog";

export function MyBookingsPage() {
  const { accessToken, clearSession } = useAuth();
  const [bookings, setBookings] = useState<BookingResource[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [pendingCancelBooking, setPendingCancelBooking] =
    useState<BookingResource | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const loadBookings = useCallback(
    async (silent = false) => {
      if (!accessToken) {
        return;
      }
      if (!silent) {
        setIsLoading(true);
      }
      setErrorMessage(null);
      try {
        const response = await fetchMyBookings(accessToken, clearSession);
        setBookings(response.bookings);
      } catch (error) {
        if (error instanceof ApiError) {
          setErrorMessage(formatApiErrorMessage(error));
        } else {
          setErrorMessage("Unable to load your bookings. Please try again.");
        }
      } finally {
        if (!silent) {
          setIsLoading(false);
        }
      }
    },
    [accessToken, clearSession],
  );

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  async function handleConfirmCancellation() {
    if (!accessToken || !pendingCancelBooking || isCancelling) {
      return;
    }
    setIsCancelling(true);
    setCancelError(null);
    try {
      const response = await cancelBooking(
        pendingCancelBooking.id,
        accessToken,
        clearSession,
      );
      setBookings((prev) =>
        prev.map((item) =>
          item.id === response.booking.id ? response.booking : item,
        ),
      );
      setPendingCancelBooking(null);
      await loadBookings(true);
    } catch (error) {
      if (error instanceof ApiError) {
        setCancelError(formatApiErrorMessage(error));
        setPendingCancelBooking(null);
        if (error.status === 409 || error.status === 404) {
          await loadBookings(true);
        }
      } else {
        setCancelError("Unable to cancel this booking. Please try again.");
        setPendingCancelBooking(null);
      }
    } finally {
      setIsCancelling(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 hover:text-orange-600"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to events
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-neutral-900 sm:text-3xl">
            My Bookings
          </h1>
        </div>
      </div>

      {cancelError ? (
        <p
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {cancelError}
        </p>
      ) : null}

      {isLoading ? (
        <div
          aria-busy="true"
          aria-label="Loading your bookings"
          className="space-y-4"
        >
          {[1, 2].map((item) => (
            <div
              key={item}
              className="h-36 animate-pulse rounded-2xl border border-neutral-200 bg-white"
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
            onClick={() => void loadBookings()}
            className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      ) : bookings.length === 0 ? (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-neutral-200 bg-white px-6 py-12 text-center">
          <Ticket className="h-10 w-10 text-orange-500" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-semibold text-neutral-900">
            No bookings yet
          </h2>
          <p className="mt-1 max-w-md text-sm text-neutral-600">
            You have not booked any event tickets yet. Browse upcoming events to
            reserve your seats.
          </p>
          <Link
            to="/"
            className="mt-5 rounded-lg bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
          >
            Browse events
          </Link>
        </section>
      ) : (
        <section aria-label="Booking history" className="space-y-4">
          {bookings.map((booking) => {
            const isCancelled = booking.status === "CANCELLED";
            const started = isEventStarted(booking.event.startsAt);
            const ineligible = isCancelled || started;

            const disabledLabel = isCancelled
              ? "Cancelled"
              : started
                ? "Event started"
                : "Cancel booking";

            return (
              <article
                key={booking.id}
                className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          isCancelled
                            ? "bg-neutral-100 text-neutral-600"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {booking.status}
                      </span>
                      <span className="font-mono text-xs text-neutral-500">
                        {booking.id}
                      </span>
                    </div>

                    <h2 className="text-lg font-bold text-neutral-900">
                      <Link
                        to={`/events/${booking.event.id}`}
                        className="hover:text-orange-600"
                      >
                        {booking.event.name}
                      </Link>
                    </h2>

                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-neutral-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar
                          className="h-4 w-4 text-orange-600"
                          aria-hidden="true"
                        />
                        {formatEventDate(booking.event.startsAt)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock
                          className="h-4 w-4 text-neutral-400"
                          aria-hidden="true"
                        />
                        Booked {formatEventDate(booking.bookedAt)}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-neutral-800">
                        <Ticket
                          className="h-4 w-4 text-rose-600"
                          aria-hidden="true"
                        />
                        {booking.tickets}{" "}
                        {booking.tickets === 1 ? "ticket" : "tickets"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col items-start gap-3 sm:items-end">
                    <div className="sm:text-right">
                      <p className="text-xs text-neutral-500">Booking total</p>
                      <p className="text-lg font-bold text-neutral-900">
                        {formatInrPrice(booking.totalPrice)}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={ineligible}
                      onClick={() => {
                        setCancelError(null);
                        setPendingCancelBooking(booking);
                      }}
                      className={
                        ineligible
                          ? "cursor-not-allowed rounded-lg bg-neutral-100 px-4 py-2 text-sm font-semibold text-neutral-400"
                          : "rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50"
                      }
                    >
                      {disabledLabel}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {pendingCancelBooking ? (
        <CancelBookingDialog
          booking={pendingCancelBooking}
          isCancelling={isCancelling}
          onClose={() => {
            if (!isCancelling) {
              setPendingCancelBooking(null);
            }
          }}
          onConfirm={handleConfirmCancellation}
        />
      ) : null}
    </div>
  );
}

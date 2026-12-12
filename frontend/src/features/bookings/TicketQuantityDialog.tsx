import { Ticket, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import {
  calculateTotalPrice,
  formatInrPrice,
  isEventStarted,
} from "../../lib/formatters";
import type { EventItem } from "../events/events.types";

const MAX_TICKETS = 2_147_483_647;

interface TicketQuantityDialogProps {
  event: EventItem;
  isSubmitting: boolean;
  isRefreshing?: boolean;
  submitError: string | null;
  onClose: () => void;
  onConfirm: (tickets: number) => Promise<void>;
}

export function parseTicketQuantity(
  raw: string,
  availableSeats: number,
): { quantity: number | null; error: string | null } {
  const trimmed = raw.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    return {
      quantity: null,
      error: "Enter a whole number of tickets.",
    };
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return {
      quantity: null,
      error: "Select at least 1 ticket.",
    };
  }
  if (parsed > availableSeats) {
    return {
      quantity: null,
      error: `Only ${availableSeats} ${availableSeats === 1 ? "seat is" : "seats are"} available.`,
    };
  }
  if (parsed > MAX_TICKETS) {
    return {
      quantity: null,
      error: "Requested ticket quantity exceeds the maximum allowed.",
    };
  }
  return { quantity: parsed, error: null };
}

export function TicketQuantityDialog({
  event,
  isSubmitting,
  isRefreshing = false,
  submitError,
  onClose,
  onConfirm,
}: TicketQuantityDialogProps) {
  const [quantityInput, setQuantityInput] = useState("1");
  const [validationError, setValidationError] = useState<string | null>(null);
  const confirmDisabled =
    isSubmitting ||
    isRefreshing ||
    event.availableSeats <= 0 ||
    isEventStarted(event.startsAt);

  useEffect(() => {
    function handleKeyDown(keyEvent: KeyboardEvent) {
      if (keyEvent.key === "Escape" && !isSubmitting) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSubmitting, onClose]);

  const quickOptions = Array.from(
    { length: Math.min(10, Math.max(0, event.availableSeats)) },
    (_, index) => index + 1,
  );

  const parsed = parseTicketQuantity(quantityInput, event.availableSeats);
  const previewTotal =
    parsed.quantity !== null
      ? formatInrPrice(calculateTotalPrice(event.ticketPrice, parsed.quantity))
      : "—";

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (confirmDisabled) {
      return;
    }
    const result = parseTicketQuantity(quantityInput, event.availableSeats);
    if (result.error || result.quantity === null) {
      setValidationError(result.error ?? "Enter a valid ticket quantity.");
      return;
    }
    setValidationError(null);
    await onConfirm(result.quantity);
  }

  const displayedError = validationError ?? submitError;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-dialog-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 text-neutral-900 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="booking-dialog-title"
              className="text-xl font-bold text-neutral-900"
            >
              How many seats?
            </h2>
            <p className="mt-1 text-sm text-neutral-600">{event.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
          {quickOptions.length > 0 ? (
            <div className="flex flex-wrap justify-center gap-2">
              {quickOptions.map((count) => {
                const selected = quantityInput.trim() === String(count);
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => {
                      setQuantityInput(String(count));
                      setValidationError(null);
                    }}
                    aria-pressed={selected}
                    className={`h-9 w-9 rounded-full text-sm font-semibold transition ${
                      selected
                        ? "bg-rose-600 text-white"
                        : "border border-neutral-300 bg-white text-neutral-800 hover:border-rose-400"
                    }`}
                  >
                    {count}
                  </button>
                );
              })}
            </div>
          ) : null}

          <div>
            <label
              htmlFor="booking-tickets"
              className="block text-sm font-medium text-neutral-700"
            >
              Number of tickets
            </label>
            <input
              id="booking-tickets"
              type="text"
              inputMode="numeric"
              value={quantityInput}
              onChange={(inputEvent) => {
                setQuantityInput(inputEvent.target.value);
                setValidationError(null);
              }}
              aria-invalid={Boolean(displayedError)}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-rose-500 focus:outline-none"
            />
            <p className="mt-1 text-xs text-neutral-500">
              {event.availableSeats}{" "}
              {event.availableSeats === 1 ? "seat" : "seats"} currently
              available
            </p>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-neutral-50 px-4 py-3">
            <span className="inline-flex items-center gap-2 text-sm text-neutral-600">
              <Ticket className="h-4 w-4 text-rose-600" aria-hidden="true" />
              Total preview
            </span>
            <span className="text-lg font-bold text-neutral-900">
              {previewTotal}
            </span>
          </div>

          {displayedError ? (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
            >
              {displayedError}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-neutral-300 px-4 py-2.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={confirmDisabled}
              className="rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Booking..." : "Confirm booking"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

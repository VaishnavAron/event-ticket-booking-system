import { useRef, useState, type FormEvent } from "react";
import { useDialogA11y } from "../../lib/useDialogA11y";
import type { EventItem } from "../events/events.types";
import { validateAddSeatsInput } from "./admin.validation";

interface AddSeatsDialogProps {
  eventItem: EventItem;
  isSubmitting: boolean;
  serverError: string | null;
  onCancel: () => void;
  onConfirm: (seats: number) => void;
}

export function AddSeatsDialog({
  eventItem,
  isSubmitting,
  serverError,
  onCancel,
  onConfirm,
}: AddSeatsDialogProps) {
  const [seatsInput, setSeatsInput] = useState("");
  const [clientError, setClientError] = useState<string | null>(null);
  const seatsInputRef = useRef<HTMLInputElement>(null);

  useDialogA11y(seatsInputRef, onCancel, isSubmitting);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const result = validateAddSeatsInput(seatsInput);
    if (!result.valid || result.seats === undefined) {
      setClientError(result.error ?? "Enter a positive whole number of seats.");
      return;
    }

    setClientError(null);
    onConfirm(result.seats);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-seats-dialog-title"
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
      >
        <h2
          id="add-seats-dialog-title"
          className="text-lg font-bold text-neutral-900"
        >
          Add seats
        </h2>
        <p className="mt-1 text-sm text-neutral-600">
          {eventItem.name} &middot; Current available seats:{" "}
          <span className="font-semibold text-neutral-900">
            {eventItem.availableSeats}
          </span>
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          {serverError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
            >
              {serverError}
            </div>
          )}

          <div>
            <label
              htmlFor="add-seats-input"
              className="block text-sm font-medium text-neutral-700"
            >
              Seats to add
            </label>
            <input
              ref={seatsInputRef}
              id="add-seats-input"
              type="number"
              min={1}
              step={1}
              value={seatsInput}
              onChange={(e) => {
                setSeatsInput(e.target.value);
                if (clientError) {
                  setClientError(null);
                }
              }}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
            />
            {clientError && (
              <p className="mt-1 text-xs text-red-700">{clientError}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
            >
              {isSubmitting ? "Adding..." : "Confirm seats"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

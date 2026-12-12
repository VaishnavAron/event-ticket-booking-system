import { AlertTriangle, X } from "lucide-react";
import { useEffect } from "react";
import { formatInrPrice } from "../../lib/formatters";
import type { BookingResource } from "./bookings.types";

interface CancelBookingDialogProps {
  booking: BookingResource;
  isCancelling: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function CancelBookingDialog({
  booking,
  isCancelling,
  onClose,
  onConfirm,
}: CancelBookingDialogProps) {
  useEffect(() => {
    function handleKeyDown(keyEvent: KeyboardEvent) {
      if (keyEvent.key === "Escape" && !isCancelling) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isCancelling, onClose]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-dialog-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 text-neutral-900 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle
              className="h-5 w-5 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <h2 id="cancel-dialog-title" className="text-lg font-bold">
              Cancel this booking?
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isCancelling}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-3 text-sm text-neutral-600">
          Cancelling releases your reserved tickets back to the event
          inventory. This action cannot be undone.
        </p>

        <div className="mt-4 space-y-1 rounded-xl bg-neutral-50 p-4 text-sm">
          <p className="font-semibold text-neutral-900">{booking.event.name}</p>
          <p className="text-neutral-600">
            {booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"} •
            Booking total:{" "}
            <span className="font-semibold text-neutral-900">
              {formatInrPrice(booking.totalPrice)}
            </span>
          </p>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isCancelling}
            className="rounded-xl border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
          >
            Keep booking
          </button>
          <button
            type="button"
            disabled={isCancelling}
            onClick={() => void onConfirm()}
            className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isCancelling ? "Cancelling..." : "Confirm cancellation"}
          </button>
        </div>
      </div>
    </div>
  );
}

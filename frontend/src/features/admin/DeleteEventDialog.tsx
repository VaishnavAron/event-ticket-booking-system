import { useRef } from "react";
import { useDialogA11y } from "../../lib/useDialogA11y";
import type { EventItem } from "../events/events.types";

interface DeleteEventDialogProps {
  eventItem: EventItem;
  isDeleting: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteEventDialog({
  eventItem,
  isDeleting,
  errorMessage,
  onCancel,
  onConfirm,
}: DeleteEventDialogProps) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  useDialogA11y(cancelButtonRef, onCancel, isDeleting);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-event-dialog-title"
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
      >
        <h2
          id="delete-event-dialog-title"
          className="text-lg font-bold text-neutral-900"
        >
          Delete event?
        </h2>
        <p className="mt-2 text-sm text-neutral-700">
          Are you sure you want to delete{" "}
          <span className="font-semibold">{eventItem.name}</span> (
          <span className="font-mono text-xs">{eventItem.eventCode}</span>)?
          This action cannot be undone.
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
          >
            {errorMessage}
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-3">
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
          >
            {isDeleting ? "Deleting..." : "Confirm delete"}
          </button>
        </div>
      </div>
    </div>
  );
}

import { useRef, useState, type FormEvent } from "react";
import { useDialogA11y } from "../../lib/useDialogA11y";
import { EVENT_CATEGORIES, SEED_CITIES } from "../events/events.constants";
import type { EventItem } from "../events/events.types";
import type { CreateEventPayload, UpdateEventPayload } from "./admin.types";
import {
  CUSTOM_CATEGORY_VALUE,
  MAX_DESCRIPTION_CHARS,
  OTHER_CITY_VALUE,
  combineVenueAndCity,
  isoToLocalDateTimeInput,
  parseCategorySelection,
  parseVenueAndCity,
  validateCreateEventForm,
  validateUpdateEventForm,
  type EventFormFieldErrors,
  type EventFormValues,
} from "./admin.validation";

interface EventFormDialogProps {
  mode: "create" | "edit";
  initialEvent?: EventItem;
  isSubmitting: boolean;
  serverError: string | null;
  serverFieldErrors: EventFormFieldErrors;
  onClose: () => void;
  onSubmitCreate: (payload: CreateEventPayload) => void;
  onSubmitEdit: (eventId: string, payload: UpdateEventPayload) => void;
}

export function EventFormDialog({
  mode,
  initialEvent,
  isSubmitting,
  serverError,
  serverFieldErrors,
  onClose,
  onSubmitCreate,
  onSubmitEdit,
}: EventFormDialogProps) {
  const [values, setValues] = useState<EventFormValues>(() => {
    const initialCategory = initialEvent
      ? parseCategorySelection(initialEvent.category)
      : { categorySelect: EVENT_CATEGORIES[0], customCategory: "" };
    const initialLocation = initialEvent
      ? parseVenueAndCity(initialEvent.venue)
      : { venueName: "", city: OTHER_CITY_VALUE };

    return {
      eventCode: initialEvent?.eventCode ?? "",
      name: initialEvent?.name ?? "",
      venue: initialLocation.venueName,
      category:
        initialCategory.categorySelect === CUSTOM_CATEGORY_VALUE
          ? initialCategory.customCategory
          : initialCategory.categorySelect,
      description: initialEvent?.description ?? "",
      startsAtLocal: initialEvent
        ? isoToLocalDateTimeInput(initialEvent.startsAt)
        : "",
      ticketPrice: initialEvent?.ticketPrice ?? "",
      availableSeats:
        initialEvent !== undefined ? String(initialEvent.availableSeats) : "",
    };
  });
  const [categorySelect, setCategorySelect] = useState<string>(() =>
    initialEvent
      ? parseCategorySelection(initialEvent.category).categorySelect
      : EVENT_CATEGORIES[0],
  );
  const [customCategory, setCustomCategory] = useState<string>(() =>
    initialEvent
      ? parseCategorySelection(initialEvent.category).customCategory
      : "",
  );
  const [city, setCity] = useState<string>(() =>
    initialEvent ? parseVenueAndCity(initialEvent.venue).city : OTHER_CITY_VALUE,
  );
  const [clientErrors, setClientErrors] = useState<EventFormFieldErrors>({});
  const eventCodeInputRef = useRef<HTMLInputElement>(null);

  useDialogA11y(eventCodeInputRef, onClose, isSubmitting);

  const fieldErrors: EventFormFieldErrors = {
    ...serverFieldErrors,
    ...clientErrors,
  };

  function updateField<K extends keyof EventFormValues>(
    key: K,
    value: EventFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setClientErrors((prev) => {
      const errorKey = key === "startsAtLocal" ? "startsAt" : key;
      if (!(errorKey in prev)) {
        return prev;
      }
      const next = { ...prev };
      delete next[errorKey as keyof EventFormFieldErrors];
      return next;
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const resolvedValues: EventFormValues = {
      ...values,
      venue: combineVenueAndCity(values.venue, city),
      category:
        categorySelect === CUSTOM_CATEGORY_VALUE
          ? customCategory
          : categorySelect,
    };

    if (mode === "create") {
      const result = validateCreateEventForm(resolvedValues);
      if (!result.valid || !result.payload) {
        setClientErrors(result.errors);
        return;
      }
      setClientErrors({});
      onSubmitCreate(result.payload);
      return;
    }

    if (!initialEvent) {
      return;
    }
    const result = validateUpdateEventForm(resolvedValues);
    if (!result.valid || !result.payload) {
      setClientErrors(result.errors);
      return;
    }
    setClientErrors({});
    onSubmitEdit(initialEvent.id, result.payload);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-form-dialog-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
      >
        <div className="flex items-center justify-between gap-4">
          <h2
            id="event-form-dialog-title"
            className="text-lg font-bold text-neutral-900"
          >
            {mode === "create" ? "Create Event" : "Edit Event"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-md px-2 py-1 text-sm text-neutral-500 hover:bg-neutral-100 disabled:opacity-50"
          >
            Close
          </button>
        </div>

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
              htmlFor="admin-event-code"
              className="block text-sm font-medium text-neutral-700"
            >
              Event code
            </label>
            <input
              ref={eventCodeInputRef}
              id="admin-event-code"
              type="text"
              value={values.eventCode}
              onChange={(e) => updateField("eventCode", e.target.value)}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
            />
            {fieldErrors.eventCode && (
              <p className="mt-1 text-xs text-red-700">
                {fieldErrors.eventCode}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="admin-event-name"
              className="block text-sm font-medium text-neutral-700"
            >
              Event name
            </label>
            <input
              id="admin-event-name"
              type="text"
              value={values.name}
              onChange={(e) => updateField("name", e.target.value)}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.name}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="admin-event-venue"
                className="block text-sm font-medium text-neutral-700"
              >
                Venue
              </label>
              <input
                id="admin-event-venue"
                type="text"
                value={values.venue}
                onChange={(e) => updateField("venue", e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
              />
              {fieldErrors.venue && (
                <p className="mt-1 text-xs text-red-700">
                  {fieldErrors.venue}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="admin-event-city"
                className="block text-sm font-medium text-neutral-700"
              >
                City
              </label>
              <select
                id="admin-event-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
              >
                {SEED_CITIES.map((seedCity) => (
                  <option key={seedCity} value={seedCity}>
                    {seedCity}
                  </option>
                ))}
                <option value={OTHER_CITY_VALUE}>Other</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="admin-event-category"
                className="block text-sm font-medium text-neutral-700"
              >
                Category
              </label>
              <select
                id="admin-event-category"
                value={categorySelect}
                onChange={(e) => {
                  const next = e.target.value;
                  setCategorySelect(next);
                  setClientErrors((prev) => {
                    if (!("category" in prev)) {
                      return prev;
                    }
                    const copy = { ...prev };
                    delete copy.category;
                    return copy;
                  });
                }}
                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm capitalize focus:border-orange-500 focus:outline-none"
              >
                {EVENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat.charAt(0).toUpperCase() + cat.slice(1)}
                  </option>
                ))}
                <option value={CUSTOM_CATEGORY_VALUE}>Custom</option>
              </select>
              {fieldErrors.category && (
                <p className="mt-1 text-xs text-red-700">
                  {fieldErrors.category}
                </p>
              )}
            </div>

            {categorySelect === CUSTOM_CATEGORY_VALUE && (
              <div>
                <label
                  htmlFor="admin-event-custom-category"
                  className="block text-sm font-medium text-neutral-700"
                >
                  Custom category
                </label>
                <input
                  id="admin-event-custom-category"
                  type="text"
                  value={customCategory}
                  onChange={(e) => {
                    setCustomCategory(e.target.value);
                    setClientErrors((prev) => {
                      if (!("category" in prev)) {
                        return prev;
                      }
                      const copy = { ...prev };
                      delete copy.category;
                      return copy;
                    });
                  }}
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="admin-event-starts-at"
                className="block text-sm font-medium text-neutral-700"
              >
                Starts at
              </label>
              <input
                id="admin-event-starts-at"
                type="datetime-local"
                value={values.startsAtLocal}
                onChange={(e) => updateField("startsAtLocal", e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
              />
              {fieldErrors.startsAt && (
                <p className="mt-1 text-xs text-red-700">
                  {fieldErrors.startsAt}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="admin-event-price"
                className="block text-sm font-medium text-neutral-700"
              >
                Ticket price (INR)
              </label>
              <input
                id="admin-event-price"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={values.ticketPrice}
                onChange={(e) => updateField("ticketPrice", e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
              />
              {fieldErrors.ticketPrice && (
                <p className="mt-1 text-xs text-red-700">
                  {fieldErrors.ticketPrice}
                </p>
              )}
            </div>
          </div>

          {mode === "create" && (
            <div>
              <label
                htmlFor="admin-event-seats"
                className="block text-sm font-medium text-neutral-700"
              >
                Available seats
              </label>
              <input
                id="admin-event-seats"
                type="number"
                min={0}
                step={1}
                value={values.availableSeats}
                onChange={(e) => updateField("availableSeats", e.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
              />
              {fieldErrors.availableSeats && (
                <p className="mt-1 text-xs text-red-700">
                  {fieldErrors.availableSeats}
                </p>
              )}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="admin-event-description"
                className="block text-sm font-medium text-neutral-700"
              >
                Description (optional)
              </label>
              <span className="text-xs text-neutral-500">
                {Array.from(values.description.trim()).length} /{" "}
                {MAX_DESCRIPTION_CHARS}
              </span>
            </div>
            <textarea
              id="admin-event-description"
              rows={3}
              value={values.description}
              onChange={(e) => updateField("description", e.target.value)}
              placeholder="Plain-text details about the event..."
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-red-700">
                {fieldErrors.description}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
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
              {isSubmitting ? "Saving..." : "Save event"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

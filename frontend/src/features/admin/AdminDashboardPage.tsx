import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ApiError, formatApiErrorMessage } from "../../lib/api-client";
import { formatEventDate, formatInrPrice } from "../../lib/formatters";
import { useAuth } from "../auth/AuthContext";
import { fetchUpcomingEvents } from "../events/events.api";
import type { EventItem } from "../events/events.types";
import {
  addAdminEventSeats,
  createAdminEvent,
  deleteAdminEvent,
  updateAdminEvent,
} from "./admin.api";
import type { CreateEventPayload, UpdateEventPayload } from "./admin.types";
import type { EventFormFieldErrors } from "./admin.validation";
import { AddSeatsDialog } from "./AddSeatsDialog";
import { DeleteEventDialog } from "./DeleteEventDialog";
import { EventFormDialog } from "./EventFormDialog";

function sortEventsByStartTime(items: EventItem[]): EventItem[] {
  return [...items].sort(
    (a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt),
  );
}

function mapApiFieldErrors(error: ApiError): EventFormFieldErrors {
  const mapped: EventFormFieldErrors = {};
  for (const detail of error.details) {
    if (
      detail.field === "eventCode" ||
      detail.field === "name" ||
      detail.field === "venue" ||
      detail.field === "category" ||
      detail.field === "description" ||
      detail.field === "startsAt" ||
      detail.field === "ticketPrice" ||
      detail.field === "availableSeats"
    ) {
      mapped[detail.field] = detail.message;
    }
  }
  return mapped;
}

export function AdminDashboardPage() {
  const { accessToken, clearSession } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [formState, setFormState] = useState<{
    mode: "create" | "edit";
    event?: EventItem;
  } | null>(null);
  const [isFormSubmitting, setIsFormSubmitting] = useState(false);
  const [formServerError, setFormServerError] = useState<string | null>(null);
  const [formFieldErrors, setFormFieldErrors] = useState<EventFormFieldErrors>(
    {},
  );

  const [deletingEvent, setDeletingEvent] = useState<EventItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [addingSeatsEvent, setAddingSeatsEvent] = useState<EventItem | null>(
    null,
  );
  const [isAddingSeats, setIsAddingSeats] = useState(false);
  const [addSeatsError, setAddSeatsError] = useState<string | null>(null);

  const loadEvents = useCallback(async () => {
    if (!accessToken) {
      return;
    }
    setLoading(true);
    setErrorMessage(null);
    try {
      const response = await fetchUpcomingEvents(accessToken, clearSession);
      setEvents(response.events);
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          return;
        }
        setErrorMessage(formatApiErrorMessage(error));
      } else {
        setErrorMessage("Unable to load events. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }, [accessToken, clearSession]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  function openCreateDialog() {
    setFormServerError(null);
    setFormFieldErrors({});
    setStatusMessage(null);
    setFormState({ mode: "create" });
  }

  function openEditDialog(eventItem: EventItem) {
    setFormServerError(null);
    setFormFieldErrors({});
    setStatusMessage(null);
    setFormState({ mode: "edit", event: eventItem });
  }

  function openAddSeatsDialog(eventItem: EventItem) {
    setAddSeatsError(null);
    setStatusMessage(null);
    setAddingSeatsEvent(eventItem);
  }

  async function handleConfirmAddSeats(seats: number) {
    if (!accessToken || !addingSeatsEvent || isAddingSeats) {
      return;
    }
    setIsAddingSeats(true);
    setAddSeatsError(null);
    try {
      const response = await addAdminEventSeats(
        addingSeatsEvent.id,
        { seats },
        accessToken,
        clearSession,
      );
      setEvents((prev) =>
        prev.map((item) =>
          item.id === response.event.id ? response.event : item,
        ),
      );
      setAddingSeatsEvent(null);
      setStatusMessage(
        `Added ${seats} seats to "${response.event.name}" (available: ${response.event.availableSeats}).`,
      );
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          return;
        }
        setAddSeatsError(formatApiErrorMessage(error));
      } else {
        setAddSeatsError("Unable to add seats. Please try again.");
      }
    } finally {
      setIsAddingSeats(false);
    }
  }

  function openDeleteDialog(eventItem: EventItem) {
    setDeleteError(null);
    setStatusMessage(null);
    setDeletingEvent(eventItem);
  }

  async function handleConfirmDelete() {
    if (!accessToken || !deletingEvent || isDeleting) {
      return;
    }
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteAdminEvent(deletingEvent.id, accessToken, clearSession);
      const deletedName = deletingEvent.name;
      setEvents((prev) => prev.filter((item) => item.id !== deletingEvent.id));
      setDeletingEvent(null);
      setStatusMessage(`Deleted "${deletedName}".`);
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          return;
        }
        setDeleteError(formatApiErrorMessage(error));
      } else {
        setDeleteError("Unable to delete event. Please try again.");
      }
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleCreateSubmit(payload: CreateEventPayload) {
    if (!accessToken || isFormSubmitting) {
      return;
    }
    setIsFormSubmitting(true);
    setFormServerError(null);
    setFormFieldErrors({});
    try {
      const response = await createAdminEvent(
        payload,
        accessToken,
        clearSession,
      );
      setEvents((prev) => sortEventsByStartTime([...prev, response.event]));
      setFormState(null);
      setStatusMessage(`Created "${response.event.name}".`);
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          return;
        }
        setFormFieldErrors(mapApiFieldErrors(error));
        setFormServerError(formatApiErrorMessage(error));
      } else {
        setFormServerError("Unable to create event. Please try again.");
      }
    } finally {
      setIsFormSubmitting(false);
    }
  }

  async function handleEditSubmit(eventId: string, payload: UpdateEventPayload) {
    if (!accessToken || isFormSubmitting) {
      return;
    }
    setIsFormSubmitting(true);
    setFormServerError(null);
    setFormFieldErrors({});
    try {
      const response = await updateAdminEvent(
        eventId,
        payload,
        accessToken,
        clearSession,
      );
      setEvents((prev) =>
        sortEventsByStartTime(
          prev.map((item) => (item.id === eventId ? response.event : item)),
        ),
      );
      setFormState(null);
      setStatusMessage(`Updated "${response.event.name}".`);
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          return;
        }
        setFormFieldErrors(mapApiFieldErrors(error));
        setFormServerError(formatApiErrorMessage(error));
      } else {
        setFormServerError("Unable to update event. Please try again.");
      }
    } finally {
      setIsFormSubmitting(false);
    }
  }

  return (
    <section aria-labelledby="admin-dashboard-heading" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/"
            className="text-sm font-medium text-orange-600 hover:text-orange-700"
          >
            &larr; Back to events
          </Link>
          <h1
            id="admin-dashboard-heading"
            className="mt-1 text-2xl font-bold tracking-tight text-neutral-900"
          >
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Manage upcoming events, ticket pricing, and seat inventory.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateDialog}
          className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
        >
          Create Event
        </button>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {statusMessage}
        </div>
      )}

      {loading && (
        <p className="text-sm text-neutral-600" role="status">
          Loading events...
        </p>
      )}

      {!loading && errorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => void loadEvents()}
            className="rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !errorMessage && events.length === 0 && (
        <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center">
          <p className="text-sm text-neutral-600">
            No upcoming events found.
          </p>
        </div>
      )}

      {!loading && !errorMessage && events.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
          <table className="min-w-full divide-y divide-neutral-200 text-left text-sm">
            <thead className="bg-neutral-50 text-xs font-semibold uppercase tracking-wide text-neutral-600">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Event
                </th>
                <th scope="col" className="px-4 py-3">
                  Code
                </th>
                <th scope="col" className="px-4 py-3">
                  Category
                </th>
                <th scope="col" className="px-4 py-3">
                  Venue
                </th>
                <th scope="col" className="px-4 py-3">
                  Starts at
                </th>
                <th scope="col" className="px-4 py-3">
                  Price
                </th>
                <th scope="col" className="px-4 py-3">
                  Seats
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {events.map((eventItem) => (
                <tr key={eventItem.id} className="hover:bg-neutral-50">
                  <td className="px-4 py-3 font-medium text-neutral-900">
                    {eventItem.name}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-neutral-700">
                    {eventItem.eventCode}
                  </td>
                  <td className="px-4 py-3 capitalize text-neutral-700">
                    {eventItem.category}
                  </td>
                  <td className="px-4 py-3 text-neutral-700">
                    {eventItem.venue}
                  </td>
                  <td className="px-4 py-3 text-neutral-700">
                    {formatEventDate(eventItem.startsAt)}
                  </td>
                  <td className="px-4 py-3 text-neutral-900">
                    {formatInrPrice(eventItem.ticketPrice)}
                  </td>
                  <td className="px-4 py-3 text-neutral-900">
                    {eventItem.availableSeats}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditDialog(eventItem)}
                        className="rounded-md border border-neutral-300 px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => openAddSeatsDialog(eventItem)}
                        className="rounded-md border border-neutral-300 px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                      >
                        Add seats
                      </button>
                      <button
                        type="button"
                        onClick={() => openDeleteDialog(eventItem)}
                        className="rounded-md border border-red-300 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {formState && (
        <EventFormDialog
          mode={formState.mode}
          initialEvent={formState.event}
          isSubmitting={isFormSubmitting}
          serverError={formServerError}
          serverFieldErrors={formFieldErrors}
          onClose={() => {
            if (!isFormSubmitting) {
              setFormState(null);
            }
          }}
          onSubmitCreate={(payload) => void handleCreateSubmit(payload)}
          onSubmitEdit={(eventId, payload) =>
            void handleEditSubmit(eventId, payload)
          }
        />
      )}

      {deletingEvent && (
        <DeleteEventDialog
          eventItem={deletingEvent}
          isDeleting={isDeleting}
          errorMessage={deleteError}
          onCancel={() => {
            if (!isDeleting) {
              setDeletingEvent(null);
            }
          }}
          onConfirm={() => void handleConfirmDelete()}
        />
      )}

      {addingSeatsEvent && (
        <AddSeatsDialog
          eventItem={addingSeatsEvent}
          isSubmitting={isAddingSeats}
          serverError={addSeatsError}
          onCancel={() => {
            if (!isAddingSeats) {
              setAddingSeatsEvent(null);
            }
          }}
          onConfirm={(seats) => void handleConfirmAddSeats(seats)}
        />
      )}
    </section>
  );
}

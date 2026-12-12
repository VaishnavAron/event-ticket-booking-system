import type { Request, Response } from "express";
import { eventIdParams } from "../events/events.schema";
import type { Booking, Event } from "../generated/prisma/client";
import { sendUnauthenticated, type AuthenticatedUser } from "../middleware/authenticate";
import { sendValidationError } from "../middleware/validation-error";
import { bookingIdParams, bookTicketsBody } from "./bookings.schema";
import { bookTickets, cancelBooking, listUserBookings } from "./bookings.service";

type PublicBookingFields = Pick<Booking, "id" | "userId" | "tickets" | "totalPrice" | "bookedAt" | "status">;
type EventSummary = Pick<Event, "id" | "name" | "startsAt">;

function toBookingResource(booking: PublicBookingFields, event: EventSummary) {
  return {
    id: booking.id,
    userId: booking.userId,
    event,
    tickets: booking.tickets,
    totalPrice: booking.totalPrice.toFixed(2),
    bookedAt: booking.bookedAt,
    status: booking.status,
  };
}

export async function book(request: Request, response: Response): Promise<void> {
  const params = eventIdParams.safeParse(request.params);
  if (!params.success) {
    sendValidationError(response, params.error);
    return;
  }

  const body = bookTicketsBody.safeParse(request.body ?? {});
  if (!body.success) {
    sendValidationError(response, body.error);
    return;
  }

  const user: AuthenticatedUser | undefined = response.locals.user;
  if (!user) {
    sendUnauthenticated(response);
    return;
  }

  const result = await bookTickets(params.data.id, user.id, body.data.tickets);
  if (result.status === "notFound") {
    response.status(404).json({
      error: { code: "NOT_FOUND", message: "Event not found.", details: [] },
    });
    return;
  }

  if (result.status === "insufficientSeats") {
    response.status(409).json({
      error: { code: "INSUFFICIENT_SEATS", message: "Not enough seats are available.", details: [] },
    });
    return;
  }

  if (result.status === "eventStarted") {
    response.status(409).json({
      error: { code: "EVENT_STARTED", message: "This event has already started.", details: [] },
    });
    return;
  }

  const { booking, event } = result;
  response.status(201).json({ booking: toBookingResource(booking, event) });
}

export async function listMine(_request: Request, response: Response): Promise<void> {
  const user: AuthenticatedUser | undefined = response.locals.user;
  if (!user) {
    sendUnauthenticated(response);
    return;
  }

  const bookings = await listUserBookings(user.id);
  response.status(200).json({
    bookings: bookings.map((booking) => toBookingResource(booking, booking.event)),
  });
}

export async function cancel(request: Request, response: Response): Promise<void> {
  const params = bookingIdParams.safeParse(request.params);
  if (!params.success) {
    sendValidationError(response, params.error);
    return;
  }

  const user: AuthenticatedUser | undefined = response.locals.user;
  if (!user) {
    sendUnauthenticated(response);
    return;
  }

  const result = await cancelBooking(params.data.id, user.id);
  if (result.status === "notFound") {
    response.status(404).json({
      error: { code: "NOT_FOUND", message: "Booking not found.", details: [] },
    });
    return;
  }

  if (result.status === "forbidden") {
    response.status(403).json({
      error: { code: "FORBIDDEN", message: "Only the booking owner may cancel it.", details: [] },
    });
    return;
  }

  if (result.status === "alreadyCancelled") {
    response.status(409).json({
      error: { code: "BOOKING_ALREADY_CANCELLED", message: "This booking is already cancelled.", details: [] },
    });
    return;
  }

  if (result.status === "eventStarted") {
    response.status(409).json({
      error: { code: "EVENT_STARTED", message: "This event has already started.", details: [] },
    });
    return;
  }

  response.status(200).json({ booking: toBookingResource(result.booking, result.event) });
}

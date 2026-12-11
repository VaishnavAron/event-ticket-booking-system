import type { Request, Response } from "express";
import { eventIdParams } from "../events/events.schema";
import { sendUnauthenticated, type AuthenticatedUser } from "../middleware/authenticate";
import { sendValidationError } from "../middleware/validation-error";
import { bookTicketsBody } from "./bookings.schema";
import { bookTickets } from "./bookings.service";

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
  response.status(201).json({
    booking: {
      id: booking.id,
      userId: booking.userId,
      event,
      tickets: booking.tickets,
      totalPrice: booking.totalPrice.toFixed(2),
      bookedAt: booking.bookedAt,
      status: booking.status,
    },
  });
}

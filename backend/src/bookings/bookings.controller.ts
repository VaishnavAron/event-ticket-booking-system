import type { NextFunction, Request, Response } from "express";
import { eventIdParams } from "../events/events.schema";
import { sendValidationError } from "../middleware/validation-error";
import { bookTicketsBody } from "./bookings.schema";

export function validateBookingRequest(request: Request, response: Response, next: NextFunction): void {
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

  next();
}

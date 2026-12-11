import type { Request, Response } from "express";
import type { ZodError } from "zod";
import type { Event } from "../generated/prisma/client";
import { addSeatsBody, createEventBody, eventIdParams, searchEventQuery, updateEventBody } from "./events.schema";
import { createEvent, deleteEvent, incrementEventSeats, listUpcomingEvents, updateEvent } from "./events.service";

function toEventResource(event: Event) {
  return { ...event, ticketPrice: event.ticketPrice.toFixed(2) };
}

function sendValidationError(response: Response, error: ZodError): void {
  sendValidationDetails(response, error.issues.map((issue) => ({
    field: issue.path.join(".") || "body",
    message: issue.message,
  })));
}

function sendValidationDetails(response: Response, details: { field: string; message: string }[]): void {
  response.status(400).json({
    error: {
      code: "VALIDATION_ERROR",
      message: "Check the submitted fields.",
      details,
    },
  });
}

function sendEventCodeConflict(response: Response): void {
  response.status(409).json({
    error: {
      code: "EVENT_CODE_EXISTS",
      message: "This event code is already in use.",
      details: [],
    },
  });
}

function sendEventNotFound(response: Response): void {
  response.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: "Event not found.",
      details: [],
    },
  });
}

export async function create(request: Request, response: Response): Promise<void> {
  const result = createEventBody.safeParse(request.body ?? {});
  if (!result.success) {
    sendValidationError(response, result.error);
    return;
  }

  const event = await createEvent(result.data);
  if (event === null) {
    sendEventCodeConflict(response);
    return;
  }

  response.status(201).json({ event: toEventResource(event) });
}

export async function update(request: Request, response: Response): Promise<void> {
  const params = eventIdParams.safeParse(request.params);
  if (!params.success) {
    sendValidationError(response, params.error);
    return;
  }

  const body = updateEventBody.safeParse(request.body ?? {});
  if (!body.success) {
    sendValidationError(response, body.error);
    return;
  }

  const result = await updateEvent(params.data.id, body.data);
  if (result.status === "duplicateCode") {
    sendEventCodeConflict(response);
    return;
  }

  if (result.status === "notFound") {
    sendEventNotFound(response);
    return;
  }

  response.status(200).json({ event: toEventResource(result.event) });
}

export async function list(_request: Request, response: Response): Promise<void> {
  const events = await listUpcomingEvents();
  response.status(200).json({ events: events.map(toEventResource) });
}

export async function addSeats(request: Request, response: Response): Promise<void> {
  const params = eventIdParams.safeParse(request.params);
  if (!params.success) {
    sendValidationError(response, params.error);
    return;
  }

  const body = addSeatsBody.safeParse(request.body ?? {});
  if (!body.success) {
    sendValidationError(response, body.error);
    return;
  }

  const result = await incrementEventSeats(params.data.id, body.data.seats);
  if (result.status === "notFound") {
    sendEventNotFound(response);
    return;
  }
  if (result.status === "overflow") {
    sendValidationDetails(response, [{
      field: "seats",
      message: "Adding these seats would exceed the maximum supported inventory.",
    }]);
    return;
  }

  response.status(200).json({ event: toEventResource(result.event) });
}

export async function remove(request: Request, response: Response): Promise<void> {
  const params = eventIdParams.safeParse(request.params);
  if (!params.success) {
    sendValidationError(response, params.error);
    return;
  }

  const result = await deleteEvent(params.data.id);
  if (result === "notFound") {
    sendEventNotFound(response);
    return;
  }

  if (result === "hasBookings") {
    response.status(409).json({
      error: {
        code: "EVENT_HAS_BOOKINGS",
        message: "This event cannot be deleted because it has booking history.",
        details: [],
      },
    });
    return;
  }

  response.status(204).end();
}

export async function search(request: Request, response: Response): Promise<void> {
  const result = searchEventQuery.safeParse(request.query);
  if (!result.success) {
    sendValidationError(response, result.error);
    return;
  }

  const events = await listUpcomingEvents(result.data);
  response.status(200).json({ events: events.map(toEventResource) });
}

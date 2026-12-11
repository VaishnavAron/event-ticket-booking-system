import type { Request, Response } from "express";
import type { ZodError } from "zod";
import type { Event } from "../generated/prisma/client";
import { createEventBody, searchEventQuery } from "./events.schema";
import { createEvent, listUpcomingEvents } from "./events.service";

function toEventResource(event: Event) {
  return { ...event, ticketPrice: event.ticketPrice.toFixed(2) };
}

function sendValidationError(response: Response, error: ZodError): void {
  response.status(400).json({
    error: {
      code: "VALIDATION_ERROR",
      message: "Check the submitted fields.",
      details: error.issues.map((issue) => ({
        field: issue.path.join(".") || "body",
        message: issue.message,
      })),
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
    response.status(409).json({
      error: {
        code: "EVENT_CODE_EXISTS",
        message: "This event code is already in use.",
        details: [],
      },
    });
    return;
  }

  response.status(201).json({ event: toEventResource(event) });
}

export async function list(_request: Request, response: Response): Promise<void> {
  const events = await listUpcomingEvents();
  response.status(200).json({ events: events.map(toEventResource) });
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

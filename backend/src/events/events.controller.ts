import type { Request, Response } from "express";
import type { Event } from "../generated/prisma/client";
import { createEventBody } from "./events.schema";
import { createEvent, listUpcomingEvents } from "./events.service";

function toEventResource(event: Event) {
  return { ...event, ticketPrice: event.ticketPrice.toFixed(2) };
}

export async function create(request: Request, response: Response): Promise<void> {
  const result = createEventBody.safeParse(request.body ?? {});
  if (!result.success) {
    response.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Check the submitted fields.",
        details: result.error.issues.map((issue) => ({
          field: issue.path.join(".") || "body",
          message: issue.message,
        })),
      },
    });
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

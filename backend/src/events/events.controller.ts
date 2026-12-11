import type { NextFunction, Request, Response } from "express";
import { createEventBody } from "./events.schema";

export function validateCreateEvent(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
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

  response.locals.eventInput = result.data;
  next();
}

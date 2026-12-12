import type { NextFunction, Request, Response } from "express";

function jsonInputError(error: unknown) {
  if (typeof error !== "object" || error === null || !("type" in error)) {
    return undefined;
  }

  switch (error.type) {
    case "entity.parse.failed":
      return { status: 400, message: "Request body must be valid JSON." };
    case "entity.too.large":
      return { status: 413, message: "Request body is too large." };
    case "charset.unsupported":
    case "encoding.unsupported":
      return { status: 415, message: "Request body encoding is not supported." };
    default:
      return undefined;
  }
}

export function handleError(
  error: unknown,
  _request: Request,
  response: Response,
  next: NextFunction,
): void {
  if (response.headersSent) {
    next(error);
    return;
  }

  const invalidBody = jsonInputError(error);
  if (invalidBody) {
    response.status(invalidBody.status).json({
      error: {
        code: "VALIDATION_ERROR",
        message: invalidBody.message,
        details: [],
      },
    });
    return;
  }

  response.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred.",
      details: [],
    },
  });
}

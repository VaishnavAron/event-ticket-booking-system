import type { Response } from "express";
import type { ZodError } from "zod";

export function sendValidationError(response: Response, error: ZodError): void {
  sendValidationDetails(response, error.issues.map((issue) => ({
    field: issue.path.join(".") || "body",
    message: issue.code === "unrecognized_keys" ? "Remove unexpected fields." : issue.message,
  })));
}

export function sendValidationDetails(
  response: Response,
  details: { field: string; message: string }[],
): void {
  response.status(400).json({
    error: {
      code: "VALIDATION_ERROR",
      message: "Check the submitted fields.",
      details,
    },
  });
}

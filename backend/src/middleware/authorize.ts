import type { NextFunction, Request, Response } from "express";
import { sendUnauthenticated, type AuthenticatedUser } from "./authenticate";

export function requireAdmin(_request: Request, response: Response, next: NextFunction): void {
  const user: AuthenticatedUser | undefined = response.locals.user;

  if (!user) {
    sendUnauthenticated(response);
    return;
  }

  if (user.role !== "ADMIN") {
    response.status(403).json({
      error: {
        code: "FORBIDDEN",
        message: "You do not have permission to access this resource.",
        details: [],
      },
    });
    return;
  }

  next();
}

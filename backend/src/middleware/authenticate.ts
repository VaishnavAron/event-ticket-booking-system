import type { NextFunction, Request, Response } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import type { Role } from "../generated/prisma/client";

export interface AuthenticatedUser {
  id: string;
  role: Role;
}

export function sendUnauthenticated(response: Response): void {
  response.status(401).json({
    error: {
      code: "UNAUTHENTICATED",
      message: "A valid access token is required.",
      details: [],
    },
  });
}

export function authenticate(request: Request, response: Response, next: NextFunction): void {
  const authorization = request.get("Authorization");
  const token = authorization?.match(/^Bearer +([^\s,]+)$/i)?.[1];

  if (!token) {
    sendUnauthenticated(response);
    return;
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is required to verify access tokens.");
  }

  let claims: string | JwtPayload;
  try {
    claims = jwt.verify(token, secret, { algorithms: ["HS256"] });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      sendUnauthenticated(response);
      return;
    }
    throw error;
  }

  if (
    typeof claims === "string" ||
    typeof claims.sub !== "string" ||
    claims.sub.length === 0 ||
    typeof claims.exp !== "number" ||
    !Number.isFinite(claims.exp) ||
    (claims.role !== "USER" && claims.role !== "ADMIN")
  ) {
    sendUnauthenticated(response);
    return;
  }

  const user: AuthenticatedUser = { id: claims.sub, role: claims.role };
  response.locals.user = user;
  next();
}

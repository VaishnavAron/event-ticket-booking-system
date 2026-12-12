import type { NextFunction, Request, Response } from "express";

function isAllowedOrigin(origin: string): boolean {
  if (!URL.canParse(origin)) {
    return false;
  }

  const url = new URL(origin);
  const isLoopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  const usesAllowedProtocol = url.protocol === "https:" || (url.protocol === "http:" && isLoopback);
  const allowedOrigins = (process.env.CORS_ALLOWED_ORIGINS ?? "").split(",").map((entry) => entry.trim());
  return usesAllowedProtocol && url.origin === origin && allowedOrigins.includes(origin);
}

export function allowFrontendOrigins(request: Request, response: Response, next: NextFunction): void {
  response.vary("Origin");
  const origin = request.get("Origin");
  if (!origin || !isAllowedOrigin(origin)) {
    next();
    return;
  }

  response.set("Access-Control-Allow-Origin", origin);
  if (request.method === "OPTIONS" && request.get("Access-Control-Request-Method")) {
    response.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE");
    response.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
    response.status(204).end();
    return;
  }

  next();
}

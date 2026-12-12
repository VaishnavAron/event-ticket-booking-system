import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { login, register } from "./auth.controller";

export const authRouter = Router();

function limitAuthAttempts() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    message: {
      error: { code: "RATE_LIMITED", message: "Too many attempts. Try again later.", details: [] },
    },
  });
}

authRouter.post("/register", limitAuthAttempts(), register);
authRouter.post("/login", limitAuthAttempts(), login);

import { Buffer } from "node:buffer";
import type { Request, Response } from "express";
import { z } from "zod";
import { loginUser, registerUser } from "./auth.service";

const credentialsSchema = z.strictObject({
  email: z
    .string({ error: "Email is required and must be a string." })
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Enter a valid email address." })),
  password: z
    .string({ error: "Password is required and must be a string." })
    .refine((password) => Array.from(password).length >= 8, {
      error: "Password must contain at least 8 characters.",
    })
    .refine((password) => Buffer.byteLength(password, "utf8") <= 72, {
      error: "Password must be at most 72 UTF-8 bytes.",
    }),
});

function readCredentials(request: Request, response: Response) {
  const result = credentialsSchema.safeParse(request.body ?? {});

  if (result.success) {
    return result.data;
  }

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
  return null;
}

export async function register(request: Request, response: Response): Promise<void> {
  const credentials = readCredentials(request, response);

  if (credentials === null) {
    return;
  }

  const { email, password } = credentials;
  const user = await registerUser(email, password);

  if (user === null) {
    response.status(409).json({
      error: {
        code: "EMAIL_ALREADY_REGISTERED",
        message: "This email is already registered.",
        details: [],
      },
    });
    return;
  }

  response.status(201).json({ user });
}

export async function login(request: Request, response: Response): Promise<void> {
  const credentials = readCredentials(request, response);

  if (credentials === null) {
    return;
  }

  const { email, password } = credentials;
  const result = await loginUser(email, password);

  if (result === null) {
    response.status(401).json({
      error: {
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password.",
        details: [],
      },
    });
    return;
  }

  response.status(200).json(result);
}

import type { Request, Response } from "express";
import { credentialsSchema } from "./auth.schema";
import { loginUser, registerUser } from "./auth.service";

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

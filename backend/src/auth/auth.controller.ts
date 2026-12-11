import type { Request, Response } from "express";
import { z } from "zod";
import { registerUser } from "./auth.service";

const registrationBody = z.object({
  email: z
    .string({ error: "Email is required and must be a string." })
    .pipe(z.email({ error: "Enter a valid email address." })),
  password: z.string({ error: "Password is required and must be a string." }),
});

export async function register(request: Request, response: Response): Promise<void> {
  const result = registrationBody.safeParse(request.body ?? {});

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

  const { email, password } = result.data;
  const user = await registerUser(email, password);

  response.status(201).json({ user });
}

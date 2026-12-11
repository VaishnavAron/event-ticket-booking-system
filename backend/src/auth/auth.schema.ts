import { Buffer } from "node:buffer";
import { z } from "zod";

export const credentialsSchema = z.strictObject({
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

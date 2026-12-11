import type { Request, Response } from "express";
import { registerUser } from "./auth.service";

export async function register(request: Request, response: Response): Promise<void> {
  const { email, password }: { email: string; password: string } = request.body;
  const user = await registerUser(email, password);

  response.status(201).json({ user });
}

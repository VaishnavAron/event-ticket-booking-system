import bcrypt from "bcrypt";
import { prisma } from "../db/prisma";

const passwordHashRounds = 12;

export async function registerUser(email: string, password: string) {
  const passwordHash = await bcrypt.hash(password, passwordHashRounds);

  return prisma.user.create({
    data: { email, passwordHash },
    select: { id: true, email: true, role: true },
  });
}

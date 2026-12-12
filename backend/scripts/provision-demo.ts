import bcrypt from "bcrypt";
import type { Prisma, Role } from "../src/generated/prisma/client";
import { seedDemoEvents } from "./seed";

type Credentials = { email: string; password: string };

class DemoProvisioningError extends Error {}

async function ensureAccount(transaction: Prisma.TransactionClient, credentials: Credentials, role: Role) {
  const existing = await transaction.user.findUnique({
    where: { email: credentials.email },
    select: { role: true, passwordHash: true },
  });
  if (existing) {
    if (existing.role !== role || !await bcrypt.compare(credentials.password, existing.passwordHash)) {
      throw new DemoProvisioningError(`Existing demo ${role} account has an incompatible role or password.`);
    }
    return 0;
  }

  const passwordHash = await bcrypt.hash(credentials.password, 12);
  await transaction.user.create({
    data: { email: credentials.email, passwordHash, role },
  });
  return 1;
}

export async function provisionDemo(
  transaction: Prisma.TransactionClient,
  user: Credentials,
  admin: Credentials,
  now: Date,
): Promise<{ accountsCreated: number; eventsInserted: number }> {
  if (user.email === admin.email) {
    throw new DemoProvisioningError("Demo USER and ADMIN must have different email addresses.");
  }

  const usersCreated = await ensureAccount(transaction, user, "USER");
  const adminsCreated = await ensureAccount(transaction, admin, "ADMIN");
  const { inserted } = await seedDemoEvents(transaction, now);
  return { accountsCreated: usersCreated + adminsCreated, eventsInserted: inserted };
}

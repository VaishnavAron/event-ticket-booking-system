import type { Prisma } from "../src/generated/prisma/client";

type Credentials = { email: string; password: string };

export async function provisionDemo(
  _transaction: Prisma.TransactionClient,
  _user: Credentials,
  _admin: Credentials,
  _now: Date,
): Promise<{ accountsCreated: number; eventsInserted: number }> {
  throw new Error("Demo provisioning is not implemented.");
}

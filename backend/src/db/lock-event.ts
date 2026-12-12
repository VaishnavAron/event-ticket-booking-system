import type { Event, Prisma } from "../generated/prisma/client";

type LockedEvent = Pick<Event, "id" | "name" | "startsAt" | "availableSeats">;

export async function lockEvent(transaction: Prisma.TransactionClient, eventId: string) {
  const [event] = await transaction.$queryRaw<LockedEvent[]>`
    SELECT "id", "name", "startsAt", "availableSeats"
    FROM "Event"
    WHERE "id" = ${eventId}::uuid
    FOR NO KEY UPDATE
  `;
  return event;
}

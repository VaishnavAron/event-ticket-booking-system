import { prisma } from "../db/prisma";
import { Prisma } from "../generated/prisma/client";

interface LockedEvent {
  id: string;
  name: string;
  startsAt: Date;
  availableSeats: number;
}

interface PurchasePrice {
  ticketPrice: Prisma.Decimal;
  totalPrice: Prisma.Decimal;
}

export function bookTickets(eventId: string, userId: string, tickets: number) {
  return prisma.$transaction(async (transaction) => {
    // Lock first so the database checks the cutoff after any wait on this event.
    const [lockedEvent] = await transaction.$queryRaw<LockedEvent[]>`
      SELECT "id", "name", "startsAt", "availableSeats"
      FROM "Event"
      WHERE "id" = ${eventId}::uuid
      FOR NO KEY UPDATE
    `;
    if (!lockedEvent) {
      return { status: "notFound" } as const;
    }

    const [price] = await transaction.$queryRaw<PurchasePrice[]>`
      UPDATE "Event"
      SET "availableSeats" = "availableSeats" - ${tickets}::integer
      WHERE "id" = ${eventId}::uuid
        AND "availableSeats" >= ${tickets}::integer
        AND "startsAt" > clock_timestamp()
      RETURNING "ticketPrice", "ticketPrice" * ${tickets}::integer AS "totalPrice"
    `;
    if (!price) {
      if (lockedEvent.availableSeats < tickets) {
        return { status: "insufficientSeats" } as const;
      }

      throw new Error("Unable to reserve seats for this event.");
    }

    const booking = await transaction.booking.create({
      data: { eventId, userId, tickets, ...price },
    });
    const event = { id: lockedEvent.id, name: lockedEvent.name, startsAt: lockedEvent.startsAt };

    return { status: "confirmed", booking, event } as const;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

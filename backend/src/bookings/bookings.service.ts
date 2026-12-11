import { prisma } from "../db/prisma";
import { Prisma } from "../generated/prisma/client";

interface LockedEvent {
  id: string;
  name: string;
  startsAt: Date;
}

interface PurchasePrice {
  ticketPrice: Prisma.Decimal;
  totalPrice: Prisma.Decimal;
}

export function bookTickets(eventId: string, userId: string, tickets: number) {
  return prisma.$transaction(async (transaction) => {
    // Lock first so the database checks the cutoff after any wait on this event.
    const [lockedEvent] = await transaction.$queryRaw<LockedEvent[]>`
      SELECT "id", "name", "startsAt"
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
      const [cutoff] = await transaction.$queryRaw<{ started: boolean }[]>`
        SELECT "startsAt" <= clock_timestamp() AS "started"
        FROM "Event"
        WHERE "id" = ${eventId}::uuid
      `;
      if (cutoff.started) {
        return { status: "eventStarted" } as const;
      }

      return { status: "insufficientSeats" } as const;
    }

    const booking = await transaction.booking.create({
      data: { eventId, userId, tickets, ...price },
    });
    const event = { id: lockedEvent.id, name: lockedEvent.name, startsAt: lockedEvent.startsAt };

    return { status: "confirmed", booking, event } as const;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

export function listUserBookings(userId: string) {
  return prisma.booking.findMany({
    where: { userId },
    orderBy: { bookedAt: "desc" },
    select: {
      id: true,
      userId: true,
      tickets: true,
      totalPrice: true,
      bookedAt: true,
      status: true,
      event: { select: { id: true, name: true, startsAt: true } },
    },
  });
}

import { prisma } from "../db/prisma";
import { isUniqueConstraintViolation } from "../db/unique-constraint";
import { Prisma, type Event } from "../generated/prisma/client";
import type { CreateEventInput, EventSearchFilters, UpdateEventInput } from "./events.schema";

export async function createEvent(input: CreateEventInput) {
  try {
    return await prisma.event.create({ data: input });
  } catch (error) {
    if (isUniqueConstraintViolation(error, "Event_eventCode_key", "eventCode")) {
      return null;
    }

    throw error;
  }
}

type UpdateEventResult =
  | { status: "updated"; event: Event }
  | { status: "duplicateCode" }
  | { status: "notFound" };

export async function updateEvent(id: string, input: UpdateEventInput): Promise<UpdateEventResult> {
  try {
    const event = await prisma.event.update({ where: { id }, data: input });
    return { status: "updated", event };
  } catch (error) {
    if (isUniqueConstraintViolation(error, "Event_eventCode_key", "eventCode")) {
      return { status: "duplicateCode" };
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return { status: "notFound" };
    }

    throw error;
  }
}

export async function deleteEvent(id: string): Promise<"deleted" | "notFound" | "hasBookings"> {
  try {
    await prisma.event.delete({ where: { id } });
    return "deleted";
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
      throw error;
    }

    if (error.code === "P2025") {
      return "notFound";
    }

    if (error.code === "P2003") {
      const adapterError = error.meta?.driverAdapterError as
        | { cause?: { constraint?: { index?: string } } }
        | undefined;
      if (adapterError?.cause?.constraint?.index === "Booking_eventId_fkey") {
        return "hasBookings";
      }
    }

    throw error;
  }
}

type IncrementEventSeatsResult =
  | { status: "updated"; event: Event }
  | { status: "overflow" }
  | { status: "notFound" };

export async function incrementEventSeats(id: string, seats: number): Promise<IncrementEventSeatsResult> {
  try {
    const event = await prisma.event.update({
      where: { id },
      data: { availableSeats: { increment: seats } },
    });
    return { status: "updated", event };
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
      throw error;
    }
    if (error.code === "P2025") {
      return { status: "notFound" };
    }
    if (error.code === "P2020") {
      return { status: "overflow" };
    }
    throw error;
  }
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function listUpcomingEvents(filters: EventSearchFilters = {}) {
  const where: Prisma.EventWhereInput = {
    startsAt: { gt: new Date(), gte: filters.startsFrom, lte: filters.startsTo },
  };
  if (filters.name !== undefined) {
    where.name = { contains: escapeLikePattern(filters.name), mode: "insensitive" };
  }
  if (filters.venue !== undefined) {
    where.venue = { contains: escapeLikePattern(filters.venue), mode: "insensitive" };
  }
  if (filters.category !== undefined) {
    where.category = { equals: escapeLikePattern(filters.category), mode: "insensitive" };
  }
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    where.ticketPrice = { gte: filters.minPrice, lte: filters.maxPrice };
  }

  return prisma.event.findMany({
    where,
    orderBy: { startsAt: "asc" },
  });
}

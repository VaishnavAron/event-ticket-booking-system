import { prisma } from "../db/prisma";
import { isUniqueConstraintViolation } from "../db/unique-constraint";
import type { Prisma } from "../generated/prisma/client";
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

export function updateEvent(id: string, input: UpdateEventInput) {
  return prisma.event.update({ where: { id }, data: input });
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

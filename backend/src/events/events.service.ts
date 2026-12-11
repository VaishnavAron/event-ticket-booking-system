import { prisma } from "../db/prisma";
import { isUniqueConstraintViolation } from "../db/unique-constraint";
import type { CreateEventInput } from "./events.schema";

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

export function listUpcomingEvents() {
  return prisma.event.findMany({
    where: { startsAt: { gt: new Date() } },
    orderBy: { startsAt: "asc" },
  });
}

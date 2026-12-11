import { prisma } from "../db/prisma";
import type { CreateEventInput } from "./events.schema";

export async function createEvent(input: CreateEventInput) {
  return prisma.event.create({ data: input });
}

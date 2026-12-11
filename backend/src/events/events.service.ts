import { prisma } from "../db/prisma";
import { Prisma } from "../generated/prisma/client";
import type { CreateEventInput } from "./events.schema";

function isDuplicateEventCode(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return false;
  }

  const adapterError = error.meta?.driverAdapterError as
    | { cause?: { constraint?: { index?: string; fields?: string[] } } }
    | undefined;
  const constraint = adapterError?.cause?.constraint;

  if (constraint?.index !== undefined) {
    return constraint.index === "Event_eventCode_key";
  }

  const fields = constraint?.fields ?? error.meta?.target;
  return Array.isArray(fields) && fields.length === 1 && fields[0] === "eventCode";
}

export async function createEvent(input: CreateEventInput) {
  try {
    return await prisma.event.create({ data: input });
  } catch (error) {
    if (isDuplicateEventCode(error)) {
      return null;
    }

    throw error;
  }
}

import { z } from "zod";

const postgresIntegerMax = 2_147_483_647;
const eventTimestamp = z.iso.datetime({ offset: true }).transform((value) => new Date(value));

export const createEventBody = z.strictObject({
  eventCode: z.string().trim().min(1).toUpperCase(),
  name: z.string().trim().min(1),
  venue: z.string().trim().min(1),
  category: z.string().trim().min(1),
  startsAt: eventTimestamp,
  ticketPrice: z.string().regex(/^\d{1,16}\.\d{2}$/, {
    error: "Enter a nonnegative decimal price with two fractional digits.",
  }),
  availableSeats: z.number().int().nonnegative().max(postgresIntegerMax),
});

export type CreateEventInput = z.infer<typeof createEventBody>;

export const searchEventQuery = z.strictObject({
  name: z.string().min(1).optional(),
  venue: z.string().min(1).optional(),
  category: z.string().min(1).optional(),
  startsFrom: eventTimestamp.optional(),
  startsTo: eventTimestamp.optional(),
}).refine(
  ({ startsFrom, startsTo }) => !startsFrom || !startsTo || startsFrom <= startsTo,
  { path: ["startsTo"], error: "End date must not be before the start date." },
);

export type EventSearchFilters = z.infer<typeof searchEventQuery>;

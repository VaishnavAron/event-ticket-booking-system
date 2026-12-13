import { z } from "zod";
import { Prisma } from "../generated/prisma/client";

const postgresIntegerMax = 2_147_483_647;
const maxEventCodeBytes = 2048;
const maxDescriptionCharacters = 2000;
const withoutNullCharacter = z.string().refine((value) => !value.includes("\u0000"), {
  error: "Text cannot contain a NUL character.",
});
const eventText = z.string().trim().min(1).pipe(withoutNullCharacter);
const searchText = z.string().min(1).pipe(withoutNullCharacter);
const eventTimestamp = z.iso.datetime({ offset: true }).transform((value) => new Date(value));
const eventPrice = z.string().regex(/^\d{1,16}\.\d{2}$/, {
  error: "Enter a nonnegative decimal price with two fractional digits.",
});
const priceBound = eventPrice.transform((value) => new Prisma.Decimal(value));

export const createEventBody = z.strictObject({
  eventCode: z.string().trim().min(1).toUpperCase().pipe(withoutNullCharacter)
    .refine((value) => Buffer.byteLength(value, "utf8") <= maxEventCodeBytes, {
      error: `Event code must be at most ${maxEventCodeBytes} UTF-8 bytes.`,
    }),
  name: eventText,
  venue: eventText,
  category: eventText,
  description: z.string().trim().pipe(withoutNullCharacter)
    .refine((value) => Array.from(value).length <= maxDescriptionCharacters, {
      error: `Description must be at most ${maxDescriptionCharacters} characters.`,
    })
    .refine((value) => !/<(?:\/?[a-z][^<>]*|![^<>]*|\?[^<>]*)>/i.test(value), {
      error: "Description must be plain text.",
    })
    .transform((value) => value === "" ? null : value)
    .nullish(),
  startsAt: eventTimestamp,
  ticketPrice: eventPrice,
  availableSeats: z.number().int().nonnegative().max(postgresIntegerMax),
});

export type CreateEventInput = z.infer<typeof createEventBody>;

export const updateEventBody = createEventBody.omit({ availableSeats: true });
export type UpdateEventInput = z.infer<typeof updateEventBody>;

export const eventIdParams = z.object({ id: z.uuid() });

export const addSeatsBody = z.strictObject({
  seats: z.number().int().positive().max(postgresIntegerMax),
});

export const searchEventQuery = z.strictObject({
  name: searchText.optional(),
  venue: searchText.optional(),
  category: searchText.optional(),
  startsFrom: eventTimestamp.optional(),
  startsTo: eventTimestamp.optional(),
  minPrice: priceBound.optional(),
  maxPrice: priceBound.optional(),
}).refine(
  ({ startsFrom, startsTo }) => !startsFrom || !startsTo || startsFrom <= startsTo,
  { path: ["startsTo"], error: "End date must not be before the start date." },
).refine(
  ({ minPrice, maxPrice }) => {
    // Invalid bounds already have field errors and may still be raw strings.
    if (!(minPrice instanceof Prisma.Decimal) || !(maxPrice instanceof Prisma.Decimal)) {
      return true;
    }

    return minPrice.lte(maxPrice);
  },
  { path: ["maxPrice"], error: "Maximum price must not be below the minimum price." },
);

export type EventSearchFilters = z.infer<typeof searchEventQuery>;

import { z } from "zod";

export const bookTicketsBody = z.strictObject({
  tickets: z.number().int().positive().max(2_147_483_647),
});

export const bookingIdParams = z.object({ id: z.uuid() });

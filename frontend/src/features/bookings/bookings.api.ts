import { apiRequest } from "../../lib/api-client";
import type { BookTicketsResponse } from "./bookings.types";

export function bookEventTickets(
  eventId: string,
  tickets: number,
  accessToken: string,
  onUnauthorized?: (tokenUsed: string) => void,
): Promise<BookTicketsResponse> {
  return apiRequest<BookTicketsResponse>(`/api/events/${eventId}/book`, {
    method: "POST",
    body: { tickets },
    accessToken,
    onUnauthorized,
  });
}

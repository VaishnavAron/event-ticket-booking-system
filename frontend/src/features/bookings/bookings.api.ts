import { apiRequest } from "../../lib/api-client";
import type {
  BookTicketsResponse,
  CancelBookingResponse,
  MyBookingsResponse,
} from "./bookings.types";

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

export function fetchMyBookings(
  accessToken: string,
  onUnauthorized?: (tokenUsed: string) => void,
): Promise<MyBookingsResponse> {
  return apiRequest<MyBookingsResponse>("/api/bookings/me", {
    method: "GET",
    accessToken,
    onUnauthorized,
  });
}

export function cancelBooking(
  bookingId: string,
  accessToken: string,
  onUnauthorized?: (tokenUsed: string) => void,
): Promise<CancelBookingResponse> {
  return apiRequest<CancelBookingResponse>(
    `/api/bookings/${bookingId}/cancel`,
    {
      method: "POST",
      accessToken,
      onUnauthorized,
    },
  );
}

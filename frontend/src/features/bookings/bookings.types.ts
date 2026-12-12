export interface BookingEventSummary {
  id: string;
  name: string;
  startsAt: string;
}

export interface BookingResource {
  id: string;
  userId: string;
  event: BookingEventSummary;
  tickets: number;
  totalPrice: string;
  bookedAt: string;
  status: "CONFIRMED" | "CANCELLED";
}

export interface BookTicketsResponse {
  booking: BookingResource;
}

export interface MyBookingsResponse {
  bookings: BookingResource[];
}

export interface CancelBookingResponse {
  booking: BookingResource;
}

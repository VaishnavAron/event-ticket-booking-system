import type { EventItem } from "../events/events.types";

export interface CreateEventPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  description?: string | null;
  startsAt: string;
  ticketPrice: string;
  availableSeats: number;
}

export type UpdateEventPayload = Omit<CreateEventPayload, "availableSeats">;

export interface EventMutationResponse {
  event: EventItem;
}

export interface AddSeatsPayload {
  seats: number;
}

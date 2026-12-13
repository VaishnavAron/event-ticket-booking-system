export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  description?: string | null;
  startsAt: string;
  ticketPrice: string;
  availableSeats: number;
}

export interface UpcomingEventsResponse {
  events: EventItem[];
}

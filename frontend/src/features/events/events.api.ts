import { apiRequest } from "../../lib/api-client";
import {
  buildApiSearchQuery,
  type EventSearchFilters,
} from "./events.filters";
import type { UpcomingEventsResponse } from "./events.types";

export function fetchUpcomingEvents(
  accessToken: string,
  onUnauthorized?: (tokenUsed: string) => void,
): Promise<UpcomingEventsResponse> {
  return apiRequest<UpcomingEventsResponse>("/api/events", {
    method: "GET",
    accessToken,
    onUnauthorized,
  });
}

export function searchEvents(
  filters: EventSearchFilters,
  accessToken: string,
  onUnauthorized?: (tokenUsed: string) => void,
): Promise<UpcomingEventsResponse> {
  const query = buildApiSearchQuery(filters).toString();
  const path = query ? `/api/events/search?${query}` : "/api/events/search";
  return apiRequest<UpcomingEventsResponse>(path, {
    method: "GET",
    accessToken,
    onUnauthorized,
  });
}

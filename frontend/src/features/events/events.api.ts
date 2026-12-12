import { apiRequest } from "../../lib/api-client";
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

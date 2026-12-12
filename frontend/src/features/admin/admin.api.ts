import { apiRequest } from "../../lib/api-client";
import type {
  AddSeatsPayload,
  CreateEventPayload,
  EventMutationResponse,
  UpdateEventPayload,
} from "./admin.types";

export function createAdminEvent(
  payload: CreateEventPayload,
  accessToken: string,
  onUnauthorized?: (tokenUsed: string) => void,
): Promise<EventMutationResponse> {
  return apiRequest<EventMutationResponse>("/api/events", {
    method: "POST",
    body: payload,
    accessToken,
    onUnauthorized,
  });
}

export function updateAdminEvent(
  eventId: string,
  payload: UpdateEventPayload,
  accessToken: string,
  onUnauthorized?: (tokenUsed: string) => void,
): Promise<EventMutationResponse> {
  return apiRequest<EventMutationResponse>(`/api/events/${eventId}`, {
    method: "PUT",
    body: payload,
    accessToken,
    onUnauthorized,
  });
}

export function deleteAdminEvent(
  eventId: string,
  accessToken: string,
  onUnauthorized?: (tokenUsed: string) => void,
): Promise<void> {
  return apiRequest<void>(`/api/events/${eventId}`, {
    method: "DELETE",
    accessToken,
    onUnauthorized,
  });
}

export function addAdminEventSeats(
  eventId: string,
  payload: AddSeatsPayload,
  accessToken: string,
  onUnauthorized?: (tokenUsed: string) => void,
): Promise<EventMutationResponse> {
  return apiRequest<EventMutationResponse>(`/api/events/${eventId}/add-seats`, {
    method: "POST",
    body: payload,
    accessToken,
    onUnauthorized,
  });
}

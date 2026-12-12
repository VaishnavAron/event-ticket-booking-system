export const SEED_CITIES = [
  "Mumbai",
  "Pune",
  "Bengaluru",
  "New Delhi",
  "Hyderabad",
  "Chennai",
  "Kolkata",
  "Ahmedabad",
] as const;

export const EVENT_CATEGORIES = [
  "concert",
  "theatre",
  "conference",
  "sports",
] as const;

const CATEGORY_IMAGE_MAP: Record<string, string> = {
  concert: "/images/concert.svg",
  theatre: "/images/theatre.svg",
  conference: "/images/conference.svg",
  sports: "/images/sports.svg",
};

export const FALLBACK_EVENT_IMAGE = "/images/event-fallback.svg";

export function getCategoryImagePath(category: string): string {
  const normalized = category.trim().toLowerCase();
  return CATEGORY_IMAGE_MAP[normalized] ?? FALLBACK_EVENT_IMAGE;
}

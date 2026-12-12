export type DatePreset = "all" | "today" | "weekend" | "custom";

export interface EventSearchFilters {
  name: string;
  venue: string;
  category: string;
  startsFrom: string;
  startsTo: string;
  minPrice: string;
  maxPrice: string;
}

export const EMPTY_EVENT_FILTERS: EventSearchFilters = {
  name: "",
  venue: "",
  category: "",
  startsFrom: "",
  startsTo: "",
  minPrice: "",
  maxPrice: "",
};

const API_FILTER_KEYS: Array<keyof EventSearchFilters> = [
  "name",
  "venue",
  "category",
  "startsFrom",
  "startsTo",
  "minPrice",
  "maxPrice",
];

export function parseFiltersFromSearchParams(searchParams: URLSearchParams): {
  filters: EventSearchFilters;
  datePreset: DatePreset;
} {
  const filters: EventSearchFilters = {
    name: searchParams.get("name") ?? "",
    venue: searchParams.get("venue") ?? "",
    category: searchParams.get("category") ?? "",
    startsFrom: searchParams.get("startsFrom") ?? "",
    startsTo: searchParams.get("startsTo") ?? "",
    minPrice: searchParams.get("minPrice") ?? "",
    maxPrice: searchParams.get("maxPrice") ?? "",
  };

  const presetParam = searchParams.get("datePreset");
  const datePreset: DatePreset =
    presetParam === "today" ||
    presetParam === "weekend" ||
    presetParam === "custom"
      ? presetParam
      : filters.startsFrom || filters.startsTo
        ? "custom"
        : "all";

  return { filters, datePreset };
}

export function buildUrlSearchParams(
  filters: EventSearchFilters,
  datePreset: DatePreset = "all",
): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of API_FILTER_KEYS) {
    const value = filters[key].trim();
    if (value) {
      params.set(key, value);
    }
  }
  if (datePreset !== "all" && (filters.startsFrom || filters.startsTo)) {
    params.set("datePreset", datePreset);
  }
  return params;
}

export function hasActiveFilters(filters: EventSearchFilters): boolean {
  return API_FILTER_KEYS.some((key) => filters[key].trim().length > 0);
}

const ADVANCED_FILTER_KEYS: Array<keyof EventSearchFilters> = [
  "venue",
  "startsFrom",
  "startsTo",
  "minPrice",
  "maxPrice",
];

export function countActiveAdvancedFilters(filters: EventSearchFilters): number {
  return ADVANCED_FILTER_KEYS.filter((key) => filters[key].trim().length > 0)
    .length;
}

const ISO_OFFSET_PATTERN = /T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i;

function toIsoBound(value: string, edge: "start" | "end"): string | null {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [year, month, day] = trimmed.split("-").map(Number);
    const localDate =
      edge === "start"
        ? new Date(year, month - 1, day, 0, 0, 0, 0)
        : new Date(year, month - 1, day, 23, 59, 59, 999);
    if (
      localDate.getFullYear() !== year ||
      localDate.getMonth() !== month - 1 ||
      localDate.getDate() !== day
    ) {
      return null;
    }
    return localDate.toISOString();
  }

  if (!ISO_OFFSET_PATTERN.test(trimmed)) {
    return null;
  }
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) {
    return null;
  }
  return new Date(parsed).toISOString();
}

const PRICE_INPUT_PATTERN = /^(\d{1,16})(?:\.(\d{1,2}))?$/;

export function normalizePriceInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return "";
  }
  const match = PRICE_INPUT_PATTERN.exec(trimmed);
  if (!match) {
    return null;
  }
  const intPart = match[1];
  const fracPart = (match[2] ?? "").padEnd(2, "0");
  return `${intPart}.${fracPart}`;
}

export function buildApiSearchQuery(
  filters: EventSearchFilters,
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.name.trim()) params.set("name", filters.name.trim());
  if (filters.venue.trim()) params.set("venue", filters.venue.trim());
  if (filters.category.trim()) params.set("category", filters.category.trim());
  if (filters.startsFrom.trim()) {
    const iso = toIsoBound(filters.startsFrom, "start");
    if (iso) params.set("startsFrom", iso);
  }
  if (filters.startsTo.trim()) {
    const iso = toIsoBound(filters.startsTo, "end");
    if (iso) params.set("startsTo", iso);
  }
  if (filters.minPrice.trim()) {
    params.set(
      "minPrice",
      normalizePriceInput(filters.minPrice) ?? filters.minPrice.trim(),
    );
  }
  if (filters.maxPrice.trim()) {
    params.set(
      "maxPrice",
      normalizePriceInput(filters.maxPrice) ?? filters.maxPrice.trim(),
    );
  }
  return params;
}

export function formatDateInputValue(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || /^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) {
    return "";
  }
  const local = new Date(parsed);
  return [
    local.getFullYear(),
    String(local.getMonth() + 1).padStart(2, "0"),
    String(local.getDate()).padStart(2, "0"),
  ].join("-");
}

export function getTodayBounds(now: Date = new Date()): {
  startsFrom: string;
  startsTo: string;
} {
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0,
    0,
  );
  const end = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999,
  );
  return {
    startsFrom: start.toISOString(),
    startsTo: end.toISOString(),
  };
}

export function getThisWeekendBounds(now: Date = new Date()): {
  startsFrom: string;
  startsTo: string;
} {
  const day = now.getDay(); // 0 = Sun, 6 = Sat
  const daysUntilSaturday = day === 0 ? 0 : 6 - day;
  const startDate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + (day === 0 ? 0 : daysUntilSaturday),
    0,
    0,
    0,
    0,
  );
  const sundayOffset = day === 0 ? 0 : daysUntilSaturday + 1;
  const endDate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + sundayOffset,
    23,
    59,
    59,
    999,
  );
  return {
    startsFrom: startDate.toISOString(),
    startsTo: endDate.toISOString(),
  };
}

function compareNormalizedPrices(a: string, b: string): number {
  const aPaise = BigInt(a.replace(".", ""));
  const bPaise = BigInt(b.replace(".", ""));
  if (aPaise < bPaise) return -1;
  if (aPaise > bPaise) return 1;
  return 0;
}

export function validateFilterRanges(
  filters: EventSearchFilters,
): string | null {
  const minRaw = filters.minPrice.trim();
  const maxRaw = filters.maxPrice.trim();
  const minNormalized = minRaw ? normalizePriceInput(minRaw) : "";
  const maxNormalized = maxRaw ? normalizePriceInput(maxRaw) : "";

  if (minRaw && minNormalized === null) {
    return "Enter a nonnegative decimal price with at most two fractional digits.";
  }

  if (maxRaw && maxNormalized === null) {
    return "Enter a nonnegative decimal price with at most two fractional digits.";
  }

  if (
    minNormalized &&
    maxNormalized &&
    compareNormalizedPrices(minNormalized, maxNormalized) > 0
  ) {
    return "Minimum price cannot exceed maximum price.";
  }

  const fromRaw = filters.startsFrom.trim();
  const toRaw = filters.startsTo.trim();
  const fromIso = fromRaw ? toIsoBound(fromRaw, "start") : null;
  const toIso = toRaw ? toIsoBound(toRaw, "end") : null;

  if ((fromRaw && fromIso === null) || (toRaw && toIso === null)) {
    return "Enter a valid calendar date.";
  }

  if (fromIso && toIso) {
    const fromMs = Date.parse(fromIso);
    const toMs = Date.parse(toIso);
    if (fromMs > toMs) {
      return "Start date must be before or equal to end date.";
    }
  }

  return null;
}

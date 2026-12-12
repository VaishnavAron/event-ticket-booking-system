import type { CreateEventPayload, UpdateEventPayload } from "./admin.types";

export const POSTGRES_INT_MAX = 2_147_483_647;
const MAX_EVENT_CODE_BYTES = 2048;

export interface EventFormValues {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAtLocal: string;
  ticketPrice: string;
  availableSeats: string;
}

export type EventFormFieldErrors = Partial<
  Record<
    | "eventCode"
    | "name"
    | "venue"
    | "category"
    | "startsAt"
    | "ticketPrice"
    | "availableSeats",
    string
  >
>;

export function normalizeEventCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function normalizeTicketPrice(raw: string): string | null {
  const trimmed = raw.trim();
  const match = /^(\d{1,16})(?:\.(\d{1,2}))?$/.exec(trimmed);
  if (!match) {
    return null;
  }
  const intPart = match[1];
  const fracPart = (match[2] ?? "").padEnd(2, "0");
  return `${intPart}.${fracPart}`;
}

export function localDateTimeToIso(localValue: string): string | null {
  const trimmed = localValue.trim();
  const match =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hours = Number(match[4]);
  const minutes = Number(match[5]);
  const seconds = match[6] ? Number(match[6]) : 0;

  const date = new Date(year, month - 1, day, hours, minutes, seconds, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hours ||
    date.getMinutes() !== minutes ||
    date.getSeconds() !== seconds
  ) {
    return null;
  }
  return date.toISOString();
}

export function isoToLocalDateTimeInput(isoTimestamp: string): string {
  const timestamp = Date.parse(isoTimestamp);
  if (Number.isNaN(timestamp)) {
    return "";
  }
  const date = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function validateCreateEventForm(
  values: EventFormValues,
  nowMs: number = Date.now(),
): {
  valid: boolean;
  errors: EventFormFieldErrors;
  payload?: CreateEventPayload;
} {
  const base = validateSharedEventFields(values, nowMs);
  const errors: EventFormFieldErrors = { ...base.errors };

  const seatsTrimmed = values.availableSeats.trim();
  let parsedSeats: number | null = null;
  if (!/^\d+$/.test(seatsTrimmed)) {
    errors.availableSeats =
      "Available seats must be a whole number of 0 or more.";
  } else {
    const num = Number(seatsTrimmed);
    if (!Number.isSafeInteger(num) || num < 0 || num > POSTGRES_INT_MAX) {
      errors.availableSeats = `Available seats must be between 0 and ${POSTGRES_INT_MAX}.`;
    } else {
      parsedSeats = num;
    }
  }

  if (Object.keys(errors).length > 0 || !base.payload || parsedSeats === null) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    payload: {
      ...base.payload,
      availableSeats: parsedSeats,
    },
  };
}

export function validateUpdateEventForm(
  values: EventFormValues,
  nowMs: number = Date.now(),
): {
  valid: boolean;
  errors: EventFormFieldErrors;
  payload?: UpdateEventPayload;
} {
  return validateSharedEventFields(values, nowMs);
}

function validateSharedEventFields(
  values: EventFormValues,
  nowMs: number,
): {
  valid: boolean;
  errors: EventFormFieldErrors;
  payload?: UpdateEventPayload;
} {
  const errors: EventFormFieldErrors = {};
  const encoder = new TextEncoder();

  const eventCode = normalizeEventCode(values.eventCode);
  if (!eventCode) {
    errors.eventCode = "Event code is required.";
  } else if (eventCode.includes("\u0000")) {
    errors.eventCode = "Event code cannot contain a NUL character.";
  } else if (encoder.encode(eventCode).length > MAX_EVENT_CODE_BYTES) {
    errors.eventCode = `Event code must be at most ${MAX_EVENT_CODE_BYTES} UTF-8 bytes.`;
  }

  const name = values.name.trim();
  if (!name) {
    errors.name = "Event name is required.";
  } else if (name.includes("\u0000")) {
    errors.name = "Event name cannot contain a NUL character.";
  }

  const venue = values.venue.trim();
  if (!venue) {
    errors.venue = "Venue is required.";
  } else if (venue.includes("\u0000")) {
    errors.venue = "Venue cannot contain a NUL character.";
  }

  const category = values.category.trim();
  if (!category) {
    errors.category = "Category is required.";
  } else if (category.includes("\u0000")) {
    errors.category = "Category cannot contain a NUL character.";
  }

  const startsAtIso = localDateTimeToIso(values.startsAtLocal);
  if (!startsAtIso) {
    errors.startsAt = "Enter a valid start date and time.";
  } else if (Date.parse(startsAtIso) <= nowMs) {
    errors.startsAt = "Start date and time must be in the future.";
  }

  const normalizedPrice = normalizeTicketPrice(values.ticketPrice);
  if (!normalizedPrice) {
    errors.ticketPrice =
      "Enter a nonnegative decimal price with up to two fractional digits.";
  }

  if (
    Object.keys(errors).length > 0 ||
    !startsAtIso ||
    normalizedPrice === null
  ) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    payload: {
      eventCode,
      name,
      venue,
      category,
      startsAt: startsAtIso,
      ticketPrice: normalizedPrice,
    },
  };
}

export function validateAddSeatsInput(raw: string): {
  valid: boolean;
  seats?: number;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return { valid: false, error: "Enter a positive whole number of seats." };
  }
  const seats = Number(trimmed);
  if (!Number.isSafeInteger(seats) || seats <= 0 || seats > POSTGRES_INT_MAX) {
    return {
      valid: false,
      error: `Seats must be a positive whole number between 1 and ${POSTGRES_INT_MAX}.`,
    };
  }
  return { valid: true, seats };
}

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const eventDateFormatter = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function formatInrPrice(decimalPrice: string): string {
  const numeric = Number(decimalPrice);
  if (!Number.isFinite(numeric)) {
    return `₹${decimalPrice}`;
  }
  if (numeric === 0) {
    return "Free";
  }
  return inrFormatter.format(numeric);
}

export function formatEventDate(isoTimestamp: string): string {
  const timestamp = Date.parse(isoTimestamp);
  if (Number.isNaN(timestamp)) {
    return isoTimestamp;
  }
  return eventDateFormatter.format(new Date(timestamp));
}

export function isEventStarted(
  isoTimestamp: string,
  nowMs: number = Date.now(),
): boolean {
  const timestamp = Date.parse(isoTimestamp);
  if (Number.isNaN(timestamp)) {
    return false;
  }
  return timestamp <= nowMs;
}

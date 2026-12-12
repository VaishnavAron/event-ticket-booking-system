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

export function calculateTotalPrice(
  decimalUnitPrice: string,
  quantity: number,
): string {
  const trimmed = decimalUnitPrice.trim();
  const match = /^(\d{1,16})(?:\.(\d{1,2}))?$/.exec(trimmed);
  if (!match || !Number.isInteger(quantity) || quantity < 0) {
    return "0.00";
  }
  const intPart = BigInt(match[1]);
  const fracPart = BigInt((match[2] ?? "").padEnd(2, "0"));
  const unitPaise = intPart * 100n + fracPart;
  const totalPaise = unitPaise * BigInt(quantity);
  const whole = totalPaise / 100n;
  const cents = totalPaise % 100n;
  return `${whole.toString()}.${cents.toString().padStart(2, "0")}`;
}

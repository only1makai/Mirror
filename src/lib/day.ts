// Calendar days as "YYYY-MM-DD" strings, in the user's own time zone. No
// "server-only" here: the check-in uses the same functions in the browser to
// notice when the server's idea of today is wrong.

export const TIME_ZONE_COOKIE = "tz";

// en-CA is the locale whose short date is already YYYY-MM-DD.
export function dayIn(timeZone: string | undefined, at = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
}

// Steps from noon UTC, so a daylight-saving change can't skip or repeat a day.
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) /
      86_400_000,
  );
}

// Shorter, for a date inside a line of text: "Feb 7".
export function formatShortDay(day: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
  }).format(new Date(`${day}T12:00:00Z`));
}

// With the year, for a date that may be from a while ago: "Dec 28, 2026".
export function formatDate(day: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${day}T12:00:00Z`));
}

export function formatDay(day: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date(`${day}T12:00:00Z`));
}

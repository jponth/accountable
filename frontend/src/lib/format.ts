/** Formatting for money, percentages and dates, using Intl with en-US. */

const moneyFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const moneyShortFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

export function money(value: number): string {
  return moneyFormat.format(Math.round(value));
}

export function moneyShort(value: number): string {
  return moneyShortFormat.format(Math.round(value));
}

export function percent(value: number): string {
  return `${Math.round(value)}%`;
}

export function share(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

/** Parse "YYYY-MM-DD" (or the date part of a timestamp) as a local calendar date. */
export function parseDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

function parseDateTime(iso: string): Date {
  const [day, time = "00:00"] = iso.split("T");
  const date = parseDate(day);
  const [h, min] = time.split(":").map(Number);
  date.setHours(h, min);
  return date;
}

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const shortDateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const longDateFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
});
const monthFormat = new Intl.DateTimeFormat("en-US", { month: "short" });

export function date(iso: string | null | undefined): string {
  return iso ? dateFormat.format(parseDate(iso)) : "";
}

export function shortDate(iso: string | null | undefined): string {
  return iso ? shortDateFormat.format(parseDate(iso)) : "";
}

export function longDate(iso: string): string {
  return longDateFormat.format(parseDate(iso));
}

/** "2026-03" to "Mar". */
export function monthLabel(month: string): string {
  return monthFormat.format(parseDate(`${month}-01`));
}

function hhmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function dateTime(iso: string): string {
  const d = parseDateTime(iso);
  return `${dateFormat.format(d)}, ${hhmm(d)}`;
}

/** "Today, 10:42", "Yesterday, 16:20" or "Mar 7, 14:30", against the server's today. */
export function activityWhen(iso: string, today: string): string {
  const d = parseDateTime(iso);
  const days = Math.round((parseDate(today).getTime() - parseDate(iso).getTime()) / 86_400_000);
  if (days === 0) return `Today, ${hhmm(d)}`;
  if (days === 1) return `Yesterday, ${hhmm(d)}`;
  return `${shortDateFormat.format(d)}, ${hhmm(d)}`;
}

/** Tag for a follow-up. `days` comes from the API, so the browser never works it out. */
export function relativeDue(days: number, overdue: boolean): string {
  if (overdue) return `${days} ${days === 1 ? "day" : "days"} overdue`;
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

/** Today's date in the browser, as "YYYY-MM-DD". */
export function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

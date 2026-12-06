import type { NowInfo } from "./types";

const pad = (n: number) => String(n).padStart(2, "0");

/** Current date + minutes in the given IANA time zone. */
export function nowInTz(timeZone: string, at: Date = new Date()): NowInfo {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

export function parseDate(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toDateString(d: Date): string {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(date: string, n: number): string {
  const d = parseDate(date);
  d.setUTCDate(d.getUTCDate() + n);
  return toDateString(d);
}

export function weekdayOf(date: string): number {
  return parseDate(date).getUTCDay();
}

/** Sunday of the week containing `date`. */
export function startOfWeek(date: string): string {
  return addDays(date, -weekdayOf(date));
}

export function startOfMonth(date: string): string {
  return date.slice(0, 8) + "01";
}

export function addMonths(date: string, n: number): string {
  const d = parseDate(startOfMonth(date));
  d.setUTCMonth(d.getUTCMonth() + n);
  return toDateString(d);
}

export function isValidDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  return toDateString(parseDate(date)) === date;
}

export function formatDate(
  date: string,
  opts: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" },
): string {
  return new Intl.DateTimeFormat("en-US", { ...opts, timeZone: "UTC" }).format(parseDate(date));
}

export function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
}

export function toHHMM(min: number): string {
  return `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
}

/** 570 -> "9:30 AM", 600 -> "10 AM" */
export function formatTime(value: number | string): string {
  const min = typeof value === "string" ? toMinutes(value) : value;
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return m ? `${h12}:${pad(m)} ${suffix}` : `${h12} ${suffix}`;
}

export function formatRange(start: number | string, end: number | string): string {
  return `${formatTime(start)} – ${formatTime(end)}`;
}

/** Postgres "09:00:00" -> "09:00" */
export function hhmm(t: string | null): string | null {
  return t ? t.slice(0, 5) : null;
}

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

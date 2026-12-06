import { site } from "@/config/site";
import { toMinutes, weekdayOf } from "./dates";
import type { CalendarData, NowInfo } from "./types";

/** Booking granularity in minutes. */
export const SLOT = 30;

export type SlotStatus = "open" | "pending" | "confirmed" | "blocked" | "closed" | "past";

export interface SlotInfo {
  status: SlotStatus;
  label?: string;
}

function overlaps(s: string, e: string, start: number, end: number) {
  return toMinutes(s) < end && toMinutes(e) > start;
}

export function rulesFor(data: CalendarData, date: string) {
  const wd = weekdayOf(date);
  return data.rules
    .filter((r) => r.weekday === wd)
    .map((r) => ({ start: toMinutes(r.start_time), end: toMinutes(r.end_time) }))
    .sort((a, b) => a.start - b.start);
}

export function isAllDayBlocked(data: CalendarData, date: string) {
  return data.blocked.some((b) => b.block_date === date && b.start_time === null);
}

/** Status of the 30-minute slot starting at `start` minutes on `date`. */
export function slotStatus(data: CalendarData, date: string, start: number, now: NowInfo): SlotInfo {
  const end = start + SLOT;
  const busy = data.busy.find(
    (b) => b.booking_date === date && overlaps(b.start_time, b.end_time, start, end),
  );
  if (busy) return { status: busy.status, label: busy.label };

  const blk = data.blocked.find(
    (b) =>
      b.block_date === date &&
      (b.start_time === null || overlaps(b.start_time, b.end_time!, start, end)),
  );
  if (blk) return { status: "blocked", label: blk.reason ?? undefined };

  const inRule = rulesFor(data, date).some((r) => r.start <= start && r.end >= end);
  if (!inRule) return { status: "closed" };

  if (date < now.date || (date === now.date && start < now.minutes + site.leadMinutes)) {
    return { status: "past" };
  }
  return { status: "open" };
}

const isOpen = (data: CalendarData, date: string, start: number, now: NowInfo) =>
  slotStatus(data, date, start, now).status === "open";

/** Start times (minutes) with at least one open slot after them. */
export function startOptions(data: CalendarData, date: string, now: NowInfo): number[] {
  const out = new Set<number>();
  for (const r of rulesFor(data, date)) {
    for (let s = r.start; s + SLOT <= r.end; s += SLOT) {
      if (s % SLOT === 0 && isOpen(data, date, s, now)) out.add(s);
    }
  }
  return [...out].sort((a, b) => a - b);
}

/** Valid end times for a given start: contiguous open slots within one window. */
export function endOptions(data: CalendarData, date: string, start: number, now: NowInfo): number[] {
  const rule = rulesFor(data, date).find((r) => r.start <= start && r.end >= start + SLOT);
  if (!rule) return [];
  const ends: number[] = [];
  for (let s = start; s + SLOT <= rule.end && isOpen(data, date, s, now); s += SLOT) {
    ends.push(s + SLOT);
  }
  return ends;
}

/** Returns an error message, or null if the range can be booked. */
export function validateRange(
  data: CalendarData,
  date: string,
  start: number,
  end: number,
  now: NowInfo,
): string | null {
  if (start % SLOT || end % SLOT) return `Times must be on ${SLOT}-minute boundaries.`;
  if (end <= start) return "End time must be after start time.";
  if (endOptions(data, date, start, now).includes(end)) return null;

  for (let s = start; s < end; s += SLOT) {
    const { status } = slotStatus(data, date, s, now);
    if (status === "closed") return "That time is outside of available hours.";
    if (status === "past") return "That time is too soon or has already passed. Please choose a later time.";
    if (status === "blocked") return "That time is unavailable. Please pick another open slot.";
    if (status === "pending" || status === "confirmed") {
      return "Sorry, that time was just requested by someone else. Please pick another open slot.";
    }
  }
  return "Please choose a continuous block of open time.";
}

/** Grid bounds (minutes) for calendar display, rounded to whole hours. */
export function gridBounds(data: CalendarData): { start: number; end: number } {
  if (!data.rules.length) return { start: 8 * 60, end: 18 * 60 };
  const starts = data.rules.map((r) => toMinutes(r.start_time));
  const ends = data.rules.map((r) => toMinutes(r.end_time));
  return {
    start: Math.floor(Math.min(...starts) / 60) * 60,
    end: Math.min(24 * 60, Math.ceil(Math.max(...ends) / 60) * 60),
  };
}

export interface DaySummary {
  open: number; // open 30-min slots
  pending: number; // pending bookings
  confirmed: number;
  off: boolean; // no hours or blocked all day
  past: boolean;
}

export function daySummary(data: CalendarData, date: string, now: NowInfo): DaySummary {
  const rules = rulesFor(data, date);
  let open = 0;
  for (const r of rules) {
    for (let s = r.start; s + SLOT <= r.end; s += SLOT) if (isOpen(data, date, s, now)) open++;
  }
  const busy = data.busy.filter((b) => b.booking_date === date);
  return {
    open,
    pending: busy.filter((b) => b.status === "pending").length,
    confirmed: busy.filter((b) => b.status === "confirmed").length,
    off: rules.length === 0 || isAllDayBlocked(data, date),
    past: date < now.date,
  };
}

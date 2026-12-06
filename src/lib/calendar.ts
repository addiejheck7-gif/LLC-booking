import type { SupabaseClient } from "@supabase/supabase-js";
import { hhmm } from "./dates";
import type { AvailabilityRule, BlockedTime, BusySlot, CalendarData } from "./types";

/** Privacy-safe calendar data (no client details), via RLS-safe RPCs. */
export async function fetchCalendarData(
  sb: SupabaseClient,
  from: string,
  to: string,
): Promise<CalendarData> {
  const [rules, busy, blocked] = await Promise.all([
    sb.from("availability_rules").select("weekday,start_time,end_time").order("weekday").order("start_time"),
    sb.rpc("get_busy_slots", { p_from: from, p_to: to }),
    sb.rpc("get_blocked_times", { p_from: from, p_to: to }),
  ]);
  if (rules.error) throw rules.error;
  if (busy.error) throw busy.error;
  if (blocked.error) throw blocked.error;

  return {
    rules: (rules.data as AvailabilityRule[]).map((r) => ({
      weekday: r.weekday,
      start_time: hhmm(r.start_time)!,
      end_time: hhmm(r.end_time)!,
    })),
    busy: (busy.data as BusySlot[]).map((b) => ({
      booking_date: b.booking_date,
      start_time: hhmm(b.start_time)!,
      end_time: hhmm(b.end_time)!,
      status: b.status,
    })),
    blocked: (blocked.data as BlockedTime[]).map((b) => ({
      block_date: b.block_date,
      start_time: hhmm(b.start_time),
      end_time: hhmm(b.end_time),
    })),
  };
}

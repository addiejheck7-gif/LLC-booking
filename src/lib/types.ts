export type RateUnit = "hour" | "visit";

export interface Service {
  id: string;
  name: string;
  description: string;
  rate: number;
  rate_unit: RateUnit;
  sort_order: number;
  active: boolean;
}

/** Times are "HH:MM" strings in the business time zone. */
export interface AvailabilityRule {
  id?: string;
  weekday: number; // 0 = Sunday
  start_time: string;
  end_time: string;
}

export interface BlockedTime {
  id?: string;
  block_date: string; // YYYY-MM-DD
  start_time: string | null; // null = all day
  end_time: string | null;
  reason?: string | null;
}

export type BookingStatus = "pending" | "confirmed" | "declined" | "cancelled";

export interface BusySlot {
  booking_date: string;
  start_time: string;
  end_time: string;
  status: "pending" | "confirmed";
  label?: string; // admin-only calendar label
}

export interface Booking {
  id: string;
  service_id: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  status: BookingStatus;
  client_name: string;
  phone: string;
  email: string;
  address: string;
  notes: string | null;
  created_at: string;
}

export interface Referral {
  id: string;
  client_name: string;
  neighborhood: string | null;
  service_id: string | null;
  quote: string;
  rating: number;
  approved: boolean;
  created_at: string;
}

export interface NowInfo {
  date: string; // YYYY-MM-DD in business tz
  minutes: number; // minutes since midnight in business tz
}

export interface CalendarData {
  rules: AvailabilityRule[];
  blocked: BlockedTime[];
  busy: BusySlot[];
}

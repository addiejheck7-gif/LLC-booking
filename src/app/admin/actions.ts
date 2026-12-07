"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkPassword, clearAdminCookie, isAdmin, setAdminCookie } from "@/lib/auth";
import { hhmm, isValidDate, toMinutes } from "@/lib/dates";
import { sendCustomerEmail, siteOrigin, type CustomerEmailKind } from "@/lib/email";
import { adminClient } from "@/lib/supabase-admin";
import type { AvailabilityRule, BookingStatus, RateUnit } from "@/lib/types";

/** `notice` is an optional message to show the owner after success (e.g. email status). */
export type ActionResult = { ok: true; notice?: string; warning?: boolean } | { ok: false; error: string };
type Notice = { notice: string; warning?: boolean };

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/;

async function run(fn: () => Promise<Notice | void>): Promise<ActionResult> {
  if (!(await isAdmin())) return { ok: false, error: "Your session expired. Please log in again." };
  try {
    const result = await fn();
    revalidatePath("/admin");
    revalidatePath("/");
    return result ? { ok: true, ...result } : { ok: true };
  } catch (err) {
    console.error("[admin action]", err);
    const msg =
      err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : "Something went wrong.";
    return { ok: false, error: msg };
  }
}

function check<T>(result: { error: unknown; data?: T }) {
  if (result.error) throw result.error;
  return result.data;
}

// ---------- Auth ----------

export async function loginAction(_prev: { error?: string } | undefined, formData: FormData) {
  if (!process.env.ADMIN_PASSWORD) return { error: "ADMIN_PASSWORD is not set on the server." };
  const password = String(formData.get("password") ?? "");
  if (!checkPassword(password)) {
    await new Promise((r) => setTimeout(r, 800)); // slow down guessing
    return { error: "Incorrect password." };
  }
  await setAdminCookie();
  redirect("/admin");
}

export async function logoutAction() {
  await clearAdminCookie();
  redirect("/admin");
}

// ---------- Bookings ----------

export async function setBookingStatus(id: string, status: BookingStatus) {
  return run(async () => {
    if (!["pending", "confirmed", "declined", "cancelled"].includes(status)) throw new Error("Invalid status.");
    const sb = adminClient();

    const { data: booking, error: findErr } = await sb.from("bookings").select("*").eq("id", id).maybeSingle();
    if (findErr) throw findErr;
    if (!booking) throw new Error("Booking not found.");
    if (booking.status === status) return; // nothing changed, don't email again

    const res = await sb.from("bookings").update({ status }).eq("id", id);
    if (res.error?.code === "23P01") throw new Error("That time now overlaps another active booking.");
    check(res);

    // Email the customer about confirm / decline / cancel.
    if (status === "pending") return;
    const { data: service } = await sb
      .from("services")
      .select("name,rate,rate_unit")
      .eq("id", booking.service_id)
      .maybeSingle();
    const result = await sendCustomerEmail(
      status as CustomerEmailKind,
      {
        serviceName: service?.name ?? booking.service_id,
        rate: Number(service?.rate ?? 0),
        rateUnit: service?.rate_unit ?? "visit",
        date: booking.booking_date,
        start: hhmm(booking.start_time)!,
        end: hhmm(booking.end_time)!,
        name: booking.client_name,
        phone: booking.phone,
        email: booking.email,
        address: booking.address,
        notes: booking.notes ?? "",
      },
      await siteOrigin(),
    );
    const verb = { confirmed: "confirmed", declined: "declined", cancelled: "cancelled" }[status];
    return result.sent
      ? { notice: `Booking ${verb}. ${booking.client_name} was emailed at ${booking.email}.` }
      : {
          notice: `Booking ${verb}, but the email to ${booking.email} wasn't sent: ${result.error ?? "unknown error"}`,
          warning: true,
        };
  });
}

// ---------- Availability ----------

export async function saveAvailability(rules: AvailabilityRule[]) {
  return run(async () => {
    const clean = rules.map((r) => ({
      weekday: Number(r.weekday),
      start_time: r.start_time,
      end_time: r.end_time,
    }));
    for (const r of clean) {
      if (!(r.weekday >= 0 && r.weekday <= 6)) throw new Error("Invalid weekday.");
      if (!TIME_RE.test(r.start_time) || !TIME_RE.test(r.end_time)) throw new Error("Please fill in every time.");
      if (toMinutes(r.end_time) <= toMinutes(r.start_time)) throw new Error("Each end time must be after its start time.");
    }
    for (let d = 0; d < 7; d++) {
      const day = clean.filter((r) => r.weekday === d).sort((a, b) => a.start_time.localeCompare(b.start_time));
      for (let i = 1; i < day.length; i++) {
        if (toMinutes(day[i].start_time) < toMinutes(day[i - 1].end_time)) {
          throw new Error("Time windows on the same day can't overlap.");
        }
      }
    }
    const sb = adminClient();
    check(await sb.from("availability_rules").delete().gte("weekday", 0));
    if (clean.length) check(await sb.from("availability_rules").insert(clean));
  });
}

export async function addBlock(input: { date: string; allDay: boolean; start: string; end: string; reason: string }) {
  return run(async () => {
    if (!isValidDate(input.date)) throw new Error("Please choose a date.");
    if (!input.allDay) {
      if (!TIME_RE.test(input.start) || !TIME_RE.test(input.end)) throw new Error("Please set start and end times.");
      if (toMinutes(input.end) <= toMinutes(input.start)) throw new Error("End must be after start.");
    }
    check(
      await adminClient().from("blocked_times").insert({
        block_date: input.date,
        start_time: input.allDay ? null : input.start,
        end_time: input.allDay ? null : input.end,
        reason: input.reason.trim().slice(0, 200) || null,
      }),
    );
  });
}

export async function deleteBlock(id: string) {
  return run(async () => {
    check(await adminClient().from("blocked_times").delete().eq("id", id));
  });
}

// ---------- Services & rates ----------

export async function updateService(input: {
  id: string;
  name: string;
  description: string;
  rate: number;
  rate_unit: RateUnit;
  active: boolean;
}) {
  return run(async () => {
    const rate = Math.round(Number(input.rate) * 100) / 100;
    if (!input.name.trim()) throw new Error("Name is required.");
    if (!(rate >= 0 && rate < 100000)) throw new Error("Please enter a valid rate.");
    if (!["hour", "visit"].includes(input.rate_unit)) throw new Error("Invalid rate unit.");
    check(
      await adminClient()
        .from("services")
        .update({
          name: input.name.trim().slice(0, 60),
          description: input.description.trim().slice(0, 400),
          rate,
          rate_unit: input.rate_unit,
          active: Boolean(input.active),
        })
        .eq("id", input.id),
    );
  });
}

// ---------- Referrals ----------

export async function addReferral(input: {
  client_name: string;
  neighborhood: string;
  service_id: string;
  quote: string;
  rating: number;
}) {
  return run(async () => {
    if (!input.client_name.trim()) throw new Error("Name is required.");
    if (input.quote.trim().length < 10) throw new Error("Review must be at least 10 characters.");
    check(
      await adminClient().from("referrals").insert({
        client_name: input.client_name.trim().slice(0, 80),
        neighborhood: input.neighborhood.trim().slice(0, 80) || null,
        service_id: input.service_id || null,
        quote: input.quote.trim().slice(0, 1000),
        rating: Math.min(5, Math.max(1, Math.round(Number(input.rating) || 5))),
        approved: true,
      }),
    );
  });
}

export async function setReferralApproved(id: string, approved: boolean) {
  return run(async () => {
    check(await adminClient().from("referrals").update({ approved }).eq("id", id));
  });
}

export async function deleteReferral(id: string) {
  return run(async () => {
    check(await adminClient().from("referrals").delete().eq("id", id));
  });
}

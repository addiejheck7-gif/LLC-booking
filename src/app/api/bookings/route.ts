import { NextResponse } from "next/server";
import { site } from "@/config/site";
import { fetchCalendarData } from "@/lib/calendar";
import { addDays, isValidDate, nowInTz, toMinutes } from "@/lib/dates";
import { sendCustomerEmail, sendNewBookingEmail, siteOrigin } from "@/lib/email";
import { validateRange } from "@/lib/slots";
import { isSupabaseConfigured, publicClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TIME_RE = /^([01]\d|2[0-4]):[0-5]\d$/;

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** POST /api/bookings: create a pending booking request and email the owner. */
export async function POST(req: Request) {
  if (!isSupabaseConfigured()) return bad("Booking is not configured yet.", 503);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return bad("Invalid request.");
  }

  // Honeypot: real people never fill this hidden field.
  if (str(body.company, 100)) return NextResponse.json({ ok: true }, { status: 201 });

  const input = {
    serviceId: str(body.serviceId, 50),
    date: str(body.date, 10),
    start: str(body.start, 5),
    end: str(body.end, 5),
    name: str(body.name, 100),
    phone: str(body.phone, 30),
    email: str(body.email, 200).toLowerCase(),
    address: str(body.address, 200),
    notes: str(body.notes, 2000),
  };

  if (!input.serviceId) return bad("Please choose a service.");
  if (!isValidDate(input.date)) return bad("Please choose a valid date.");
  if (!TIME_RE.test(input.start) || !TIME_RE.test(input.end)) return bad("Please choose a start and end time.");
  if (!input.name) return bad("Please enter your name.");
  if (input.phone.replace(/\D/g, "").length < 7) return bad("Please enter a valid phone number.");
  if (!EMAIL_RE.test(input.email)) return bad("Please enter a valid email address.");
  if (!input.address) return bad("Please enter your address or neighborhood.");

  const now = nowInTz(site.timezone);
  if (input.date < now.date) return bad("That date has already passed.");
  if (input.date > addDays(now.date, site.maxDaysAhead)) {
    return bad(`Bookings can be made up to ${site.maxDaysAhead} days ahead.`);
  }

  const sb = publicClient();

  const { data: service, error: serviceErr } = await sb
    .from("services")
    .select("id,name,rate,rate_unit,active")
    .eq("id", input.serviceId)
    .maybeSingle();
  if (serviceErr) {
    console.error("[bookings] service lookup", serviceErr);
    return bad("Something went wrong. Please try again.", 500);
  }
  if (!service || !service.active) return bad("That service is not available.");

  // Server-side availability check (the database re-checks too).
  try {
    const cal = await fetchCalendarData(sb, input.date, input.date);
    const startMin = toMinutes(input.start);
    const endMin = toMinutes(input.end);
    if (startMin % 30 || endMin % 30 || endMin <= startMin) return bad("Please choose a valid time range.");
    const problem = validateRange(cal, input.date, startMin, endMin, now);
    if (problem) return bad(problem, 409);
  } catch (err) {
    console.error("[bookings] availability", err);
    return bad("Could not check availability. Please try again.", 500);
  }

  // Insert without returning rows: the public key cannot read bookings back.
  const { error } = await sb.from("bookings").insert({
    service_id: input.serviceId,
    booking_date: input.date,
    start_time: input.start,
    end_time: input.end,
    status: "pending",
    client_name: input.name,
    phone: input.phone,
    email: input.email,
    address: input.address,
    notes: input.notes || null,
  });

  if (error) {
    if (error.code === "23P01") {
      return bad("Sorry, someone just requested that time. Please pick another open slot.", 409);
    }
    if (error.code === "P0001") return bad(error.message, 409);
    console.error("[bookings] insert", error);
    return bad("Could not save your booking. Please try again.", 500);
  }

  const origin = await siteOrigin();
  const details = {
    serviceName: service.name,
    rate: Number(service.rate),
    rateUnit: service.rate_unit,
    ...input,
  };
  // Owner alert + customer "request received" email, in parallel.
  // Email problems never fail the booking; they're logged on the server.
  const [ownerEmail, customerEmail] = await Promise.all([
    sendNewBookingEmail(details, `${origin}/admin`),
    sendCustomerEmail("received", details, origin),
  ]);

  return NextResponse.json(
    { ok: true, emailed: ownerEmail.sent, customerEmailed: customerEmail.sent },
    { status: 201 },
  );
}

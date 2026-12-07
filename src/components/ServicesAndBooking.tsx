"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, CircleCheck, Clock, LoaderCircle } from "lucide-react";
import { site } from "@/config/site";
import AvailabilityCalendar, {
  visibleRange,
  type CalendarView,
} from "@/components/AvailabilityCalendar";
import ServiceIcon, { serviceTint } from "@/components/ServiceIcon";
import { Eyebrow } from "@/components/SiteChrome";
import { addDays, formatDate, formatRange, formatTime, toHHMM } from "@/lib/dates";
import { money, rateLabel } from "@/lib/format";
import { endOptions, startOptions } from "@/lib/slots";
import type { CalendarData, NowInfo, Service } from "@/lib/types";

const NOTES_HINT: Record<string, string> = {
  babysitting: "Kids' ages, allergies, bedtime routine, house rules…",
  "dog-walking": "Dog's name, breed, leash/harness location, temperament, key or door code…",
  "plant-watering": "Number of plants, which need special care, where the watering can is…",
  "kid-pickup": "School/activity name, pickup time & door, who to ask for, drop-off address…",
};

const emptyContact = { name: "", phone: "", email: "", address: "", notes: "", company: "" };

export default function ServicesAndBooking({
  services,
  initialDate,
}: {
  services: Service[];
  initialDate: string;
}) {
  // Calendar state
  const [view, setView] = useState<CalendarView>("week");
  const [anchor, setAnchor] = useState(initialDate);
  const [data, setData] = useState<CalendarData | null>(null);
  const [now, setNow] = useState<NowInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState<{ from: string; to: string } | null>(null);

  // Form state
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [date, setDate] = useState("");
  const [start, setStart] = useState<number | null>(null);
  const [end, setEnd] = useState<number | null>(null);
  const [contact, setContact] = useState(emptyContact);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ when: string; service: string; customerEmailed: boolean } | null>(null);

  const formRef = useRef<HTMLFormElement>(null);
  const { from, to } = visibleRange(view, anchor);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/availability?from=${from}&to=${to}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not load availability.");
      setData({ rules: json.rules, blocked: json.blocked, busy: json.busy });
      setNow(json.now);
      setLoaded({ from, to });
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Could not load availability.");
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  // Keep the calendar fresh while the page is open.
  useEffect(() => {
    const onFocus = () => setReloadKey((k) => k + 1);
    window.addEventListener("focus", onFocus);
    const id = window.setInterval(onFocus, 60_000);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.clearInterval(id);
    };
  }, []);

  // Only trust slot data for dates inside the range we actually loaded.
  const covered = Boolean(data && now && date && loaded && date >= loaded.from && date <= loaded.to);
  const starts = useMemo(
    () => (covered ? startOptions(data!, date, now!) : []),
    [covered, data, now, date],
  );
  const ends = useMemo(
    () => (covered && start !== null ? endOptions(data!, date, start, now!) : []),
    [covered, data, now, date, start],
  );

  // If the chosen slot becomes unavailable after a refresh, clear it.
  useEffect(() => {
    if (!covered) return;
    if (start !== null && !starts.includes(start)) {
      setStart(null);
      setEnd(null);
    } else if (end !== null && start !== null && !ends.includes(end)) {
      setEnd(ends.at(-1) ?? null);
    }
  }, [covered, starts, ends, start, end]);

  const service = services.find((s) => s.id === serviceId);
  const estimate =
    service && start !== null && end !== null
      ? service.rate_unit === "hour"
        ? Number(service.rate) * ((end - start) / 60)
        : Number(service.rate)
      : null;

  function chooseDate(d: string) {
    setDate(d);
    setAnchor(d);
    setStart(null);
    setEnd(null);
    setSuccess(null);
  }

  function pickSlot(d: string, s: number) {
    if (!data || !now) return;
    setDate(d);
    setStart(s);
    const options = endOptions(data, d, s, now);
    setEnd(options.find((e) => e >= s + 60) ?? options.at(-1) ?? null);
    setSuccess(null);
    setFormError(null);
    if (window.innerWidth < 1024) {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function pickDay(d: string) {
    setDate(d);
    setStart(null);
    setEnd(null);
    setSuccess(null);
    if (!d.startsWith(anchor.slice(0, 7))) setAnchor(d);
  }

  function bookService(id: string) {
    setServiceId(id);
    document.getElementById("book")?.scrollIntoView({ behavior: "smooth" });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!serviceId || !date || start === null || end === null) {
      setFormError("Please pick a service, date and an open time from the calendar.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serviceId, date, start: toHHMM(start), end: toHHMM(end), ...contact }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(json.error || "Something went wrong. Please try again.");
        if (res.status === 409) setReloadKey((k) => k + 1);
        return;
      }
      setSuccess({
        service: service?.name ?? "Your booking",
        when: `${formatDate(date, { weekday: "long", month: "long", day: "numeric" })}, ${formatRange(start, end)}`,
        customerEmailed: Boolean(json.customerEmailed),
      });
      setContact(emptyContact);
      setStart(null);
      setEnd(null);
      setReloadKey((k) => k + 1);
    } catch {
      setFormError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const set = (k: keyof typeof contact) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setContact((c) => ({ ...c, [k]: e.target.value }));

  const minDate = now?.date ?? initialDate;
  const maxDate = addDays(minDate, site.maxDaysAhead);

  return (
    <>
      {/* ---------------- Services & Rates ---------------- */}
      <section id="services" className="scroll-mt-20 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <Eyebrow>Services & rates</Eyebrow>
            <h2 className="mt-4 text-4xl font-extrabold sm:text-5xl">Help around the house, done right</h2>
            <p className="mt-3 text-stone-600">
              Simple, upfront pricing. Every request is reviewed and confirmed personally.
            </p>
          </div>
          {services.length === 0 ? (
            <p className="mt-10 text-stone-500">Services will appear here once the database is set up.</p>
          ) : (
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {services.map((s) => (
                <article key={s.id} className={`card group flex flex-col bg-gradient-to-b ${serviceTint(s.id).card} to-white to-60% p-6 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-brand-900/10`}>
                  <div className={`flex size-14 items-center justify-center rounded-2xl ${serviceTint(s.id).tile} transition duration-300 group-hover:-rotate-6 group-hover:scale-105`}>
                    <ServiceIcon id={s.id} className="size-6" />
                  </div>
                  <h3 className="mt-5 text-xl font-bold">{s.name}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-stone-600">{s.description}</p>
                  <p className="mt-5 font-display text-3xl font-extrabold text-stone-900">
                    {money(s.rate)}
                    <span className="text-sm font-medium text-stone-500"> / {s.rate_unit}</span>
                  </p>
                  <button type="button" onClick={() => bookService(s.id)} className="btn-secondary mt-4 w-full">
                    Book {s.name.toLowerCase()}
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ---------------- Availability & Booking ---------------- */}
      <section id="book" className="scroll-mt-20 rounded-[2.5rem] bg-gradient-to-b from-white via-white to-brand-50/70 py-16 shadow-[0_-20px_60px_-40px_rgb(200_24_102/0.35)] sm:mx-3 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <Eyebrow>Availability</Eyebrow>
            <h2 className="mt-4 text-4xl font-extrabold sm:text-5xl">Pick a time that works for you</h2>
            <p className="mt-3 text-stone-600">
              Tap any pink slot to start a request. Times are shown in local time ({site.timezone.replace("_", " ")}).
            </p>
          </div>

          <div className="mt-10 grid gap-8 lg:grid-cols-5">
            <div className="lg:col-span-3">
              <AvailabilityCalendar
                view={view}
                onViewChange={setView}
                anchor={anchor}
                onAnchorChange={setAnchor}
                data={data}
                now={now}
                loading={loading}
                error={loadError}
                selection={date ? { date, start, end } : undefined}
                onPickSlot={pickSlot}
                onPickDay={pickDay}
              />

              {view === "month" && date && data && now && (
                <div className="card mt-4 p-4">
                  <p className="text-sm font-semibold text-stone-800">
                    Open start times on {formatDate(date, { weekday: "long", month: "long", day: "numeric" })}
                  </p>
                  {starts.length ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {starts.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => pickSlot(date, s)}
                          className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${
                            s === start
                              ? "border-brand-700 bg-brand-700 text-white"
                              : "border-brand-200 bg-brand-50 text-brand-800 hover:bg-brand-100"
                          }`}
                        >
                          {formatTime(s)}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-stone-500">No open times this day. Try another date.</p>
                  )}
                </div>
              )}
            </div>

            <div className="lg:col-span-2">
              <form
                ref={formRef}
                onSubmit={submit}
                className="card scroll-mt-24 space-y-4 p-5 sm:p-6 lg:sticky lg:top-24"
                noValidate={false}
              >
                <h3 className="text-2xl font-bold">Request a booking</h3>

                {success && (
                  <div className="flex gap-3 rounded-xl bg-brand-50 p-4 text-sm text-brand-900 ring-1 ring-brand-200" role="status">
                    <CircleCheck className="mt-0.5 size-5 shrink-0 text-brand-700" />
                    <div>
                      <p className="font-semibold">Request sent!</p>
                      <p className="mt-1">
                        {success.service}, {success.when}. Your time is held as <strong>pending</strong>; you&apos;ll
                        hear back soon to confirm.
                        {success.customerEmailed && " We've emailed you a copy of your request."}
                      </p>
                    </div>
                  </div>
                )}

                <div>
                  <label className="label" htmlFor="service">Service</label>
                  <select
                    id="service"
                    className="field"
                    value={serviceId}
                    onChange={(e) => setServiceId(e.target.value)}
                    required
                  >
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({rateLabel(s.rate, s.rate_unit)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="label" htmlFor="date">
                      <CalendarDays className="mr-1 inline size-4 text-stone-400" />
                      Date
                    </label>
                    <input
                      id="date"
                      type="date"
                      className="field"
                      value={date}
                      min={minDate}
                      max={maxDate}
                      onChange={(e) => chooseDate(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="start">
                      <Clock className="mr-1 inline size-4 text-stone-400" />
                      Start
                    </label>
                    <select
                      id="start"
                      className="field"
                      value={start ?? ""}
                      disabled={!date || !starts.length}
                      onChange={(e) => {
                        if (!e.target.value) return;
                        pickSlot(date, Number(e.target.value));
                      }}
                      required
                    >
                      <option value="">{!date ? "Pick a date" : starts.length ? "Select" : "No openings"}</option>
                      {starts.map((s) => (
                        <option key={s} value={s}>{formatTime(s)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="end">End</label>
                    <select
                      id="end"
                      className="field"
                      value={end ?? ""}
                      disabled={start === null}
                      onChange={(e) => setEnd(Number(e.target.value))}
                      required
                    >
                      {start === null && <option value="">—</option>}
                      {ends.map((s) => (
                        <option key={s} value={s}>{formatTime(s)}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {estimate !== null && service && (
                  <p className="rounded-lg bg-stone-50 px-3 py-2 text-sm text-stone-600">
                    Estimated: <strong className="text-stone-900">{money(Math.round(estimate * 100) / 100)}</strong>
                    {service.rate_unit === "hour" ? ` (${(end! - start!) / 60} hr × ${money(service.rate)})` : " per visit"}
                  </p>
                )}

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="name">Your name</label>
                    <input id="name" className="field" autoComplete="name" value={contact.name} onChange={set("name")} required maxLength={100} />
                  </div>
                  <div>
                    <label className="label" htmlFor="phone">Phone</label>
                    <input id="phone" type="tel" className="field" autoComplete="tel" value={contact.phone} onChange={set("phone")} required maxLength={30} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="email">Email</label>
                  <input id="email" type="email" className="field" autoComplete="email" value={contact.email} onChange={set("email")} required maxLength={200} />
                </div>
                <div>
                  <label className="label" htmlFor="address">Address or neighborhood</label>
                  <input id="address" className="field" autoComplete="street-address" value={contact.address} onChange={set("address")} required maxLength={200} />
                </div>
                <div>
                  <label className="label" htmlFor="notes">Special notes</label>
                  <textarea
                    id="notes"
                    rows={3}
                    className="field resize-y"
                    placeholder={NOTES_HINT[serviceId] ?? "Anything I should know?"}
                    value={contact.notes}
                    onChange={set("notes")}
                    maxLength={2000}
                  />
                </div>

                {/* Honeypot for bots */}
                <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                  <label htmlFor="company">Company</label>
                  <input id="company" tabIndex={-1} autoComplete="off" value={contact.company} onChange={set("company")} />
                </div>

                {formError && (
                  <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-rose-200" role="alert">
                    {formError}
                  </p>
                )}

                <button type="submit" className="btn-primary w-full py-3" disabled={submitting}>
                  {submitting && <LoaderCircle className="size-4 animate-spin" />}
                  {submitting ? "Sending…" : "Send booking request"}
                </button>
                <p className="text-center text-xs text-stone-500">
                  No payment now. Your slot is held as pending until confirmed.
                </p>
              </form>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

"use client";

import { useState, useTransition } from "react";
import {
  CalendarX2,
  Check,
  CircleCheck,
  Eye,
  EyeOff,
  LoaderCircle,
  Mail,
  MapPin,
  Phone,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  addBlock,
  addReferral,
  deleteBlock,
  deleteReferral,
  saveAvailability,
  setBookingStatus,
  setReferralApproved,
  updateService,
  type ActionResult,
} from "@/app/admin/actions";
import ServiceIcon from "@/components/ServiceIcon";
import { Stars } from "@/components/ReferralsSection";
import { formatDate, formatRange, toMinutes, WEEKDAYS } from "@/lib/dates";
import { money } from "@/lib/format";
import type { AvailabilityRule, BlockedTime, Booking, BookingStatus, NowInfo, Referral, Service } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

function useRunner() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const run = (
    fn: () => Promise<ActionResult>,
    okMessage?: string,
    onOk?: (res: Extract<ActionResult, { ok: true }>) => void,
  ) =>
    startTransition(async () => {
      setError(null);
      const res = await fn();
      if (!res.ok) return setError(res.error);
      onOk?.(res);
      if (okMessage) {
        setFlash(okMessage);
        setTimeout(() => setFlash(null), 2500);
      }
    });
  return { pending, error, flash, run };
}

function Feedback({ error, flash }: { error: string | null; flash: string | null }) {
  if (error) return <p className="text-sm text-rose-700" role="alert">{error}</p>;
  if (flash)
    return (
      <p className="inline-flex items-center gap-1 text-sm text-brand-700" role="status">
        <CircleCheck className="size-4" /> {flash}
      </p>
    );
  return null;
}

function Panel({ title, description, children, action }: {
  title: string;
  description?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          {description && <p className="mt-1 text-sm text-stone-500">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

const STATUS_BADGE: Record<BookingStatus, string> = {
  pending: "bg-amber-100 text-amber-800 ring-amber-200",
  confirmed: "bg-brand-50 text-brand-800 ring-brand-200",
  declined: "bg-stone-100 text-stone-600 ring-stone-200",
  cancelled: "bg-stone-100 text-stone-600 ring-stone-200",
};

/* ------------------------------------------------------------------ */
/* Bookings                                                            */
/* ------------------------------------------------------------------ */

export function BookingsPanel({ bookings, services, now }: { bookings: Booking[]; services: Service[]; now: NowInfo }) {
  const [filter, setFilter] = useState<"pending" | "confirmed" | "history">("pending");
  const pending = bookings.filter((b) => b.status === "pending");
  const confirmed = bookings.filter((b) => b.status === "confirmed" && b.booking_date >= now.date);
  const history = bookings
    .filter((b) => !pending.includes(b) && !confirmed.includes(b))
    .sort((a, b) => (a.booking_date < b.booking_date ? 1 : -1));
  const list = { pending, confirmed, history }[filter];
  const [notice, setNotice] = useState<{ text: string; warning: boolean } | null>(null);

  const filters = [
    { id: "pending" as const, label: "Pending", count: pending.length },
    { id: "confirmed" as const, label: "Upcoming confirmed", count: confirmed.length },
    { id: "history" as const, label: "Past, declined & cancelled", count: history.length },
  ];

  return (
    <Panel
      title="Bookings"
      description="Confirming, declining or cancelling updates the public calendar immediately and emails the client."
    >
      {notice && (
        <div
          role="status"
          className={`mb-5 flex items-start justify-between gap-3 rounded-xl px-4 py-3 text-sm ring-1 ${
            notice.warning ? "bg-amber-50 text-amber-900 ring-amber-200" : "bg-brand-50 text-brand-900 ring-brand-200"
          }`}
        >
          <p className="flex items-start gap-2">
            {notice.warning ? <Mail className="mt-0.5 size-4 shrink-0" /> : <CircleCheck className="mt-0.5 size-4 shrink-0" />}
            {notice.text}
          </p>
          <button onClick={() => setNotice(null)} aria-label="Dismiss" className="rounded p-0.5 opacity-60 hover:opacity-100">
            <X className="size-4" />
          </button>
        </div>
      )}
      <div className="mb-5 flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 transition ${
              filter === f.id ? "bg-stone-900 text-white ring-stone-900" : "bg-white text-stone-600 ring-stone-200 hover:bg-stone-50"
            }`}
          >
            {f.label} <span className="opacity-70">({f.count})</span>
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="rounded-xl bg-stone-50 p-6 text-center text-sm text-stone-500">Nothing here right now.</p>
      ) : (
        <div className="space-y-4">
          {list.map((b) => (
            <BookingCard
              key={b.id}
              booking={b}
              service={services.find((s) => s.id === b.service_id)}
              onNotice={(text, warning) => setNotice({ text, warning })}
            />
          ))}
        </div>
      )}
    </Panel>
  );
}

function BookingCard({
  booking: b,
  service,
  onNotice,
}: {
  booking: Booking;
  service?: Service;
  onNotice: (text: string, warning: boolean) => void;
}) {
  const { pending, error, run } = useRunner();
  const hours = (toMinutes(b.end_time) - toMinutes(b.start_time)) / 60;
  const estimate = service ? (service.rate_unit === "hour" ? service.rate * hours : service.rate) : null;

  const act = (status: BookingStatus, question?: string) => {
    if (question && !window.confirm(question)) return;
    run(() => setBookingStatus(b.id, status), undefined, (res) => res.notice && onNotice(res.notice, !!res.warning));
  };

  return (
    <article className="rounded-xl border border-stone-200 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
            <ServiceIcon id={b.service_id} className="size-5" />
          </div>
          <div>
            <p className="font-semibold">
              {service?.name ?? b.service_id}
              <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-medium capitalize ring-1 ${STATUS_BADGE[b.status]}`}>
                {b.status}
              </span>
            </p>
            <p className="text-sm text-stone-600">
              {formatDate(b.booking_date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })} ·{" "}
              {formatRange(b.start_time, b.end_time)}
              {estimate !== null && <span className="text-stone-400"> · est. {money(Math.round(estimate * 100) / 100)}</span>}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {pending && <LoaderCircle className="size-5 animate-spin self-center text-stone-400" />}
          {b.status === "pending" && (
            <>
              <button className="btn-primary px-4 py-2" disabled={pending} onClick={() => act("confirmed")}>
                <Check className="size-4" /> Confirm
              </button>
              <button
                className="btn-secondary px-4 py-2 text-rose-700"
                disabled={pending}
                onClick={() => act("declined", `Decline this request? The time slot will open back up and ${b.client_name} will be emailed.`)}
              >
                <X className="size-4" /> Decline
              </button>
            </>
          )}
          {b.status === "confirmed" && (
            <button
              className="btn-secondary px-4 py-2 text-rose-700"
              disabled={pending}
              onClick={() => act("cancelled", `Cancel this confirmed booking? The time slot will open back up and ${b.client_name} will be emailed.`)}
            >
              <X className="size-4" /> Cancel booking
            </button>
          )}
        </div>
      </div>

      <dl className="mt-4 grid gap-x-6 gap-y-2 rounded-lg bg-stone-50 p-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-stone-500">Client</dt>
          <dd className="font-medium">{b.client_name}</dd>
        </div>
        <div>
          <dt className="text-xs text-stone-500">Phone</dt>
          <dd>
            <a href={`tel:${b.phone}`} className="inline-flex items-center gap-1 text-brand-700 hover:underline">
              <Phone className="size-3.5" /> {b.phone}
            </a>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-stone-500">Email</dt>
          <dd className="truncate">
            <a href={`mailto:${b.email}`} className="inline-flex items-center gap-1 text-brand-700 hover:underline">
              <Mail className="size-3.5" /> {b.email}
            </a>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-stone-500">Address / neighborhood</dt>
          <dd>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.address)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-brand-700 hover:underline"
            >
              <MapPin className="size-3.5" /> {b.address}
            </a>
          </dd>
        </div>
        {b.notes && (
          <div className="sm:col-span-2">
            <dt className="text-xs text-stone-500">Notes</dt>
            <dd className="whitespace-pre-wrap">{b.notes}</dd>
          </div>
        )}
      </dl>
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-xs text-stone-400">Requested {new Date(b.created_at).toLocaleString()}</p>
        <Feedback error={error} flash={null} />
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Weekly hours + time off                                             */
/* ------------------------------------------------------------------ */

export function AvailabilityPanel({ rules, blocks, now }: { rules: AvailabilityRule[]; blocks: BlockedTime[]; now: NowInfo }) {
  return (
    <div className="space-y-6">
      <WeeklyHours initial={rules} />
      <TimeOff blocks={blocks} now={now} />
    </div>
  );
}

function WeeklyHours({ initial }: { initial: AvailabilityRule[] }) {
  const [rules, setRules] = useState(() => initial.map(({ weekday, start_time, end_time }) => ({ weekday, start_time, end_time })));
  const [dirty, setDirty] = useState(false);
  const { pending, error, flash, run } = useRunner();

  const update = (next: AvailabilityRule[]) => {
    setRules(next);
    setDirty(true);
  };
  const order = [1, 2, 3, 4, 5, 6, 0]; // Monday first

  return (
    <Panel
      title="Weekly recurring hours"
      description="Clients can only book inside these windows. Add more than one window per day for a break."
      action={
        <div className="flex items-center gap-3">
          <Feedback error={error} flash={flash} />
          <button
            className="btn-primary"
            disabled={pending || !dirty}
            onClick={() => run(() => saveAvailability(rules), "Hours saved", () => setDirty(false))}
          >
            {pending && <LoaderCircle className="size-4 animate-spin" />}
            Save hours
          </button>
        </div>
      }
    >
      <div className="divide-y divide-stone-100">
        {order.map((wd) => {
          const dayRules = rules.map((r, i) => ({ r, i })).filter(({ r }) => r.weekday === wd);
          return (
            <div key={wd} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-start">
              <div className="w-32 shrink-0 pt-2 text-sm font-semibold">{WEEKDAYS[wd]}</div>
              <div className="flex flex-1 flex-col gap-2">
                {dayRules.length === 0 && <p className="pt-2 text-sm text-stone-400">Unavailable</p>}
                {dayRules.map(({ r, i }) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      type="time"
                      step={1800}
                      className="field w-36"
                      value={r.start_time}
                      aria-label={`${WEEKDAYS[wd]} start`}
                      onChange={(e) => update(rules.map((x, j) => (j === i ? { ...x, start_time: e.target.value } : x)))}
                    />
                    <span className="text-stone-400">to</span>
                    <input
                      type="time"
                      step={1800}
                      className="field w-36"
                      value={r.end_time}
                      aria-label={`${WEEKDAYS[wd]} end`}
                      onChange={(e) => update(rules.map((x, j) => (j === i ? { ...x, end_time: e.target.value } : x)))}
                    />
                    <button
                      className="rounded-lg p-2 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Remove window"
                      onClick={() => update(rules.filter((_, j) => j !== i))}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                className="self-start rounded-lg px-3 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50"
                onClick={() => {
                  const last = dayRules.at(-1)?.r;
                  const start = last ? last.end_time : "09:00";
                  const endMin = Math.min(toMinutes(start) + 180, 24 * 60);
                  const end = `${String(Math.floor(endMin / 60)).padStart(2, "0")}:${String(endMin % 60).padStart(2, "0")}`;
                  update([...rules, { weekday: wd, start_time: start, end_time: end }]);
                }}
              >
                <Plus className="mr-1 inline size-4" /> Add hours
              </button>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-stone-500">Times snap to 30-minute slots on the booking calendar.</p>
    </Panel>
  );
}

function TimeOff({ blocks, now }: { blocks: BlockedTime[]; now: NowInfo }) {
  const [form, setForm] = useState({ date: "", allDay: true, start: "09:00", end: "12:00", reason: "" });
  const { pending, error, flash, run } = useRunner();
  const upcoming = blocks.filter((b) => b.block_date >= now.date);

  return (
    <Panel title="Block off personal time" description="Blocked dates show as unavailable to clients. Reasons stay private.">
      <form
        className="grid gap-3 rounded-xl bg-stone-50 p-4 sm:grid-cols-[1fr_auto_auto_auto_1.5fr_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => addBlock(form), "Time blocked", () => setForm((f) => ({ ...f, date: "", reason: "" })));
        }}
      >
        <div>
          <label className="label" htmlFor="b-date">Date</label>
          <input id="b-date" type="date" className="field" min={now.date} value={form.date} required onChange={(e) => setForm({ ...form, date: e.target.value })} />
        </div>
        <label className="flex items-center gap-2 pb-2.5 text-sm font-medium">
          <input type="checkbox" className="size-4 accent-brand-700" checked={form.allDay} onChange={(e) => setForm({ ...form, allDay: e.target.checked })} />
          All day
        </label>
        <div>
          <label className="label" htmlFor="b-start">From</label>
          <input id="b-start" type="time" step={1800} className="field" disabled={form.allDay} value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="b-end">To</label>
          <input id="b-end" type="time" step={1800} className="field" disabled={form.allDay} value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="b-reason">Private note (optional)</label>
          <input id="b-reason" className="field" placeholder="e.g. Dentist, family trip" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
        </div>
        <button className="btn-primary" disabled={pending}>
          {pending ? <LoaderCircle className="size-4 animate-spin" /> : <CalendarX2 className="size-4" />}
          Block
        </button>
      </form>
      <div className="mt-2 min-h-5"><Feedback error={error} flash={flash} /></div>

      {upcoming.length === 0 ? (
        <p className="mt-2 text-sm text-stone-500">No upcoming time off.</p>
      ) : (
        <ul className="mt-2 divide-y divide-stone-100">
          {upcoming.map((b) => (
            <BlockRow key={b.id} block={b} />
          ))}
        </ul>
      )}
    </Panel>
  );
}

function BlockRow({ block: b }: { block: BlockedTime }) {
  const { pending, error, run } = useRunner();
  return (
    <li className="flex items-center justify-between gap-3 py-3 text-sm">
      <div>
        <span className="font-medium">{formatDate(b.block_date, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}</span>
        <span className="text-stone-500"> · {b.start_time ? formatRange(b.start_time, b.end_time!) : "All day"}</span>
        {b.reason && <span className="text-stone-400"> · {b.reason}</span>}
        {error && <span className="ml-2 text-rose-700">{error}</span>}
      </div>
      <button
        className="rounded-lg p-2 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
        aria-label="Remove block"
        disabled={pending}
        onClick={() => run(() => deleteBlock(b.id!))}
      >
        {pending ? <LoaderCircle className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
      </button>
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Services & rates                                                    */
/* ------------------------------------------------------------------ */

export function RatesPanel({ services }: { services: Service[] }) {
  return (
    <Panel title="Services & rates" description="Changes appear on the public site right away.">
      <div className="space-y-4">
        {services.map((s) => (
          <ServiceEditor key={s.id} service={s} />
        ))}
      </div>
    </Panel>
  );
}

function ServiceEditor({ service }: { service: Service }) {
  const [s, setS] = useState(service);
  const [dirty, setDirty] = useState(false);
  const { pending, error, flash, run } = useRunner();
  const set = (patch: Partial<Service>) => {
    setS({ ...s, ...patch });
    setDirty(true);
  };

  return (
    <div className="rounded-xl border border-stone-200 p-4">
      <div className="grid gap-3 sm:grid-cols-[auto_1fr_8rem_8rem] sm:items-end">
        <div className="hidden size-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700 sm:flex">
          <ServiceIcon id={s.id} className="size-5" />
        </div>
        <div>
          <label className="label" htmlFor={`n-${s.id}`}>Name</label>
          <input id={`n-${s.id}`} className="field" value={s.name} onChange={(e) => set({ name: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor={`r-${s.id}`}>Rate ($)</label>
          <input
            id={`r-${s.id}`}
            type="number"
            min={0}
            step="0.5"
            className="field"
            value={s.rate}
            onChange={(e) => set({ rate: e.target.value === "" ? 0 : Number(e.target.value) })}
          />
        </div>
        <div>
          <label className="label" htmlFor={`u-${s.id}`}>Per</label>
          <select id={`u-${s.id}`} className="field" value={s.rate_unit} onChange={(e) => set({ rate_unit: e.target.value as Service["rate_unit"] })}>
            <option value="hour">Hour</option>
            <option value="visit">Visit</option>
          </select>
        </div>
      </div>
      <div className="mt-3">
        <label className="label" htmlFor={`d-${s.id}`}>Description</label>
        <textarea id={`d-${s.id}`} rows={2} className="field resize-y" value={s.description} onChange={(e) => set({ description: e.target.value })} />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="size-4 accent-brand-700" checked={s.active} onChange={(e) => set({ active: e.target.checked })} />
          Offered (visible on site)
        </label>
        <div className="flex items-center gap-3">
          <Feedback error={error} flash={flash} />
          <button className="btn-primary px-4 py-2" disabled={pending || !dirty} onClick={() => run(() => updateService(s), "Saved", () => setDirty(false))}>
            {pending && <LoaderCircle className="size-4 animate-spin" />}
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Referrals                                                           */
/* ------------------------------------------------------------------ */

export function ReferralsPanel({ referrals, services }: { referrals: Referral[]; services: Service[] }) {
  const empty = { client_name: "", neighborhood: "", service_id: "", quote: "", rating: 5 };
  const [form, setForm] = useState(empty);
  const { pending, error, flash, run } = useRunner();

  return (
    <div className="space-y-6">
      <Panel title="Add a referral" description="Add a review you received by text or in person. It's published immediately.">
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => addReferral(form), "Referral added", () => setForm(empty));
          }}
        >
          <div>
            <label className="label" htmlFor="a-name">Client name</label>
            <input id="a-name" className="field" required value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="a-hood">Neighborhood</label>
            <input id="a-hood" className="field" value={form.neighborhood} onChange={(e) => setForm({ ...form, neighborhood: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="a-svc">Service</label>
            <select id="a-svc" className="field" value={form.service_id} onChange={(e) => setForm({ ...form, service_id: e.target.value })}>
              <option value="">General</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="a-rating">Rating</label>
            <select id="a-rating" className="field" value={form.rating} onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>{n} stars</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="a-quote">Review</label>
            <textarea id="a-quote" rows={3} className="field resize-y" required minLength={10} value={form.quote} onChange={(e) => setForm({ ...form, quote: e.target.value })} />
          </div>
          <div className="flex items-center gap-3 sm:col-span-2">
            <button className="btn-primary" disabled={pending}>
              {pending ? <LoaderCircle className="size-4 animate-spin" /> : <Plus className="size-4" />}
              Add referral
            </button>
            <Feedback error={error} flash={flash} />
          </div>
        </form>
      </Panel>

      <Panel title="All referrals" description="Reviews submitted on the site stay hidden until you approve them.">
        {referrals.length === 0 ? (
          <p className="text-sm text-stone-500">No referrals yet.</p>
        ) : (
          <ul className="space-y-3">
            {referrals.map((r) => (
              <ReferralRow key={r.id} referral={r} serviceName={services.find((s) => s.id === r.service_id)?.name} />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function ReferralRow({ referral: r, serviceName }: { referral: Referral; serviceName?: string }) {
  const { pending, error, run } = useRunner();
  return (
    <li className={`rounded-xl border p-4 ${r.approved ? "border-stone-200" : "border-amber-300 bg-amber-50/50"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Stars rating={r.rating} className="size-3.5" />
            <span className="text-sm font-semibold">{r.client_name}</span>
            <span className="text-sm text-stone-500">{[r.neighborhood, serviceName].filter(Boolean).join(" · ")}</span>
            {!r.approved && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Awaiting approval</span>}
          </div>
          <p className="mt-2 text-sm text-stone-700">“{r.quote}”</p>
          {error && <p className="mt-1 text-sm text-rose-700">{error}</p>}
        </div>
        <div className="flex gap-2">
          <button
            className={r.approved ? "btn-secondary px-3 py-2" : "btn-primary px-3 py-2"}
            disabled={pending}
            onClick={() => run(() => setReferralApproved(r.id, !r.approved))}
          >
            {r.approved ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            {r.approved ? "Hide" : "Approve"}
          </button>
          <button
            className="btn-secondary px-3 py-2 text-rose-700"
            disabled={pending}
            aria-label="Delete referral"
            onClick={() => window.confirm("Delete this referral permanently?") && run(() => deleteReferral(r.id))}
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>
    </li>
  );
}

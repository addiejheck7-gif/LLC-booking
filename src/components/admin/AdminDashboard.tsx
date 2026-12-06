"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, ClipboardList, Clock3, DollarSign, LogOut, MessageSquareQuote } from "lucide-react";
import { logoutAction } from "@/app/admin/actions";
import AvailabilityCalendar, { type CalendarView } from "@/components/AvailabilityCalendar";
import type { AvailabilityRule, BlockedTime, Booking, CalendarData, NowInfo, Referral, Service } from "@/lib/types";
import { AvailabilityPanel, BookingsPanel, RatesPanel, ReferralsPanel } from "./Panels";

type Tab = "bookings" | "calendar" | "availability" | "rates" | "referrals";

export interface AdminProps {
  businessName: string;
  now: NowInfo;
  bookings: Booking[];
  rules: AvailabilityRule[];
  blocks: BlockedTime[];
  services: Service[];
  referrals: Referral[];
}

export default function AdminDashboard(props: AdminProps) {
  const { businessName, now, bookings, rules, blocks, services, referrals } = props;
  const [tab, setTab] = useState<Tab>("bookings");
  const [view, setView] = useState<CalendarView>("week");
  const [anchor, setAnchor] = useState(now.date);

  const serviceName = (id: string) => services.find((s) => s.id === id)?.name ?? id;
  const pending = bookings.filter((b) => b.status === "pending");
  const upcoming = bookings.filter((b) => b.status === "confirmed" && b.booking_date >= now.date);
  const unapproved = referrals.filter((r) => !r.approved);

  // Admin calendar: same engine as the public one, with client names as labels.
  const calendarData: CalendarData = useMemo(
    () => ({
      rules,
      blocked: blocks.map((b) => ({ ...b, reason: b.reason || "Blocked" })),
      busy: bookings
        .filter((b): b is Booking & { status: "pending" | "confirmed" } =>
          b.status === "pending" || b.status === "confirmed",
        )
        .map((b) => ({
          booking_date: b.booking_date,
          start_time: b.start_time,
          end_time: b.end_time,
          status: b.status,
          label: `${b.client_name.split(" ")[0]} · ${serviceName(b.service_id)}${b.status === "pending" ? " (pending)" : ""}`,
        })),
    }),
    [rules, blocks, bookings, services],
  );

  const tabs: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: "bookings", label: "Bookings", icon: ClipboardList, badge: pending.length },
    { id: "calendar", label: "Calendar", icon: CalendarDays },
    { id: "availability", label: "Hours & time off", icon: Clock3 },
    { id: "rates", label: "Services & rates", icon: DollarSign },
    { id: "referrals", label: "Referrals", icon: MessageSquareQuote, badge: unapproved.length },
  ];

  return (
    <div className="min-h-dvh bg-stone-100">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-stone-500">Owner dashboard</p>
            <p className="font-bold">{businessName}</p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/" className="btn-secondary px-3 py-2">View site</Link>
            <form action={logoutAction}>
              <button className="btn-secondary px-3 py-2" aria-label="Log out">
                <LogOut className="size-4" /> <span className="hidden sm:inline">Log out</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="Pending requests" value={pending.length} tone="amber" onClick={() => setTab("bookings")} />
          <Stat label="Upcoming confirmed" value={upcoming.length} tone="brand" onClick={() => setTab("bookings")} />
          <Stat label="Reviews awaiting approval" value={unapproved.length} tone="stone" onClick={() => setTab("referrals")} />
        </div>

        <nav className="mt-8 flex gap-1 overflow-x-auto rounded-xl bg-white p-1 shadow-sm ring-1 ring-stone-200" role="tablist">
          {tabs.map(({ id, label, icon: Icon, badge }) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                tab === id ? "bg-brand-700 text-white" : "text-stone-600 hover:bg-stone-100"
              }`}
            >
              <Icon className="size-4" />
              {label}
              {!!badge && (
                <span
                  className={`rounded-full px-1.5 text-xs font-semibold ${
                    tab === id ? "bg-white/25 text-white" : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="mt-6">
          {tab === "bookings" && <BookingsPanel bookings={bookings} services={services} now={now} />}
          {tab === "calendar" && (
            <AvailabilityCalendar
              view={view}
              onViewChange={setView}
              anchor={anchor}
              onAnchorChange={setAnchor}
              data={calendarData}
              now={now}
              detailed
              onPickDay={(d) => {
                setAnchor(d);
                setView("week");
              }}
            />
          )}
          {tab === "availability" && <AvailabilityPanel rules={rules} blocks={blocks} now={now} />}
          {tab === "rates" && <RatesPanel services={services} />}
          {tab === "referrals" && <ReferralsPanel referrals={referrals} services={services} />}
        </div>
      </main>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
  onClick,
}: {
  label: string;
  value: number;
  tone: "amber" | "brand" | "stone";
  onClick: () => void;
}) {
  const color = { amber: "text-amber-700", brand: "text-brand-700", stone: "text-stone-700" }[tone];
  return (
    <button onClick={onClick} className="card p-5 text-left transition hover:shadow-md">
      <p className="text-sm text-stone-500">{label}</p>
      <p className={`mt-1 text-3xl font-bold ${color}`}>{value}</p>
    </button>
  );
}

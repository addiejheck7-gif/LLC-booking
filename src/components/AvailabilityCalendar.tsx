"use client";

import { Fragment } from "react";
import { ChevronLeft, ChevronRight, LoaderCircle } from "lucide-react";
import {
  addDays,
  addMonths,
  formatDate,
  formatTime,
  parseDate,
  startOfMonth,
  startOfWeek,
} from "@/lib/dates";
import { daySummary, gridBounds, SLOT, slotStatus, type SlotStatus } from "@/lib/slots";
import type { CalendarData, NowInfo } from "@/lib/types";

export type CalendarView = "week" | "month";

export interface CalendarSelection {
  date: string;
  start: number | null;
  end: number | null;
}

export function visibleRange(view: CalendarView, anchor: string) {
  const from = view === "week" ? startOfWeek(anchor) : startOfWeek(startOfMonth(anchor));
  return { from, to: addDays(from, view === "week" ? 6 : 41) };
}

const CELL: Record<SlotStatus, string> = {
  open: "bg-brand-100 hover:bg-brand-200 cursor-pointer",
  pending: "bg-amber-100 text-amber-900",
  confirmed: "bg-violet-200 text-violet-900",
  blocked: "bg-stone-200 text-stone-600 hatch",
  closed: "bg-white",
  past: "bg-stone-100/70",
};

const DEFAULT_LABEL: Partial<Record<SlotStatus, string>> = {
  pending: "Pending",
  confirmed: "Booked",
  blocked: "Unavailable",
};

interface Props {
  view: CalendarView;
  onViewChange: (v: CalendarView) => void;
  anchor: string;
  onAnchorChange: (d: string) => void;
  data: CalendarData | null;
  now: NowInfo | null;
  loading?: boolean;
  error?: string | null;
  selection?: CalendarSelection;
  onPickSlot?: (date: string, start: number) => void;
  onPickDay?: (date: string) => void;
  /** Admin mode: show labels from data and booking counts. */
  detailed?: boolean;
}

export default function AvailabilityCalendar(props: Props) {
  const { view, onViewChange, anchor, onAnchorChange, data, now, loading, error } = props;

  const { from, to } = visibleRange(view, anchor);
  const title =
    view === "week"
      ? `${formatDate(from, { month: "short", day: "numeric" })} – ${formatDate(to, {
          month: "short",
          day: "numeric",
          year: "numeric",
        })}`
      : formatDate(startOfMonth(anchor), { month: "long", year: "numeric" });

  const step = (dir: 1 | -1) =>
    onAnchorChange(view === "week" ? addDays(anchor, 7 * dir) : addMonths(anchor, dir));

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 px-4 py-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => step(-1)}
            className="rounded-lg p-2 text-stone-600 hover:bg-stone-100"
            aria-label={view === "week" ? "Previous week" : "Previous month"}
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => step(1)}
            className="rounded-lg p-2 text-stone-600 hover:bg-stone-100"
            aria-label={view === "week" ? "Next week" : "Next month"}
          >
            <ChevronRight className="size-5" />
          </button>
          <h3 className="ml-1 text-base font-semibold text-stone-900">{title}</h3>
          {loading && <LoaderCircle className="ml-2 size-4 animate-spin text-stone-400" aria-label="Loading" />}
        </div>
        <div className="flex items-center gap-2">
          {now && (
            <button
              type="button"
              onClick={() => onAnchorChange(now.date)}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-stone-600 hover:bg-stone-100"
            >
              Today
            </button>
          )}
          <div className="inline-flex rounded-lg bg-stone-100 p-1 text-sm font-medium" role="tablist">
            {(["week", "month"] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={view === v}
                onClick={() => onViewChange(v)}
                className={`rounded-md px-3 py-1 capitalize transition ${
                  view === v ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error ? (
        <p className="p-6 text-sm text-rose-700">{error}</p>
      ) : !data || !now ? (
        <div className="flex h-72 items-center justify-center text-sm text-stone-400">
          <LoaderCircle className="mr-2 size-4 animate-spin" /> Loading availability…
        </div>
      ) : view === "week" ? (
        <WeekGrid {...props} data={data} now={now} from={from} />
      ) : (
        <MonthGrid {...props} data={data} now={now} from={from} />
      )}

      <Legend showSelection={!props.detailed} />
    </div>
  );
}

function WeekGrid({
  data,
  now,
  from,
  selection,
  onPickSlot,
  detailed,
}: Props & { data: CalendarData; now: NowInfo; from: string }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const bounds = gridBounds(data);
  const times: number[] = [];
  for (let t = bounds.start; t < bounds.end; t += SLOT) times.push(t);

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[640px] px-2 pb-3 sm:px-4">
        <div className="sticky top-0 grid grid-cols-[3.5rem_repeat(7,minmax(0,1fr))] gap-x-1 bg-white py-2">
          <div />
          {days.map((d) => {
            const isToday = d === now.date;
            return (
              <div key={d} className="text-center">
                <div className="text-xs font-medium uppercase tracking-wide text-stone-500">
                  {formatDate(d, { weekday: "short" })}
                </div>
                <div
                  className={`mx-auto mt-0.5 flex size-8 items-center justify-center rounded-full text-sm font-semibold ${
                    isToday ? "bg-brand-700 text-white" : "text-stone-800"
                  }`}
                >
                  {parseDate(d).getUTCDate()}
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-[3.5rem_repeat(7,minmax(0,1fr))] gap-x-1">
          {times.map((t) => (
            <Fragment key={t}>
              <div className="relative h-7 pr-2 text-right text-[11px] leading-none text-stone-400">
                {t % 60 === 0 && <span className="relative -top-1.5">{formatTime(t)}</span>}
              </div>
              {days.map((d) => {
                const info = slotStatus(data, d, t, now);
                const prev = t > bounds.start ? slotStatus(data, d, t - SLOT, now) : null;
                const runStart = !prev || prev.status !== info.status || prev.label !== info.label;
                const label = runStart
                  ? detailed
                    ? (info.label ?? DEFAULT_LABEL[info.status])
                    : DEFAULT_LABEL[info.status]
                  : undefined;
                const selected =
                  selection?.date === d &&
                  selection.start !== null &&
                  t >= selection.start &&
                  t < (selection.end ?? selection.start + SLOT);
                const clickable = info.status === "open" && !!onPickSlot;
                const cls = `relative h-7 w-full overflow-hidden px-1.5 text-left text-[11px] font-medium leading-7 ${
                  t % 60 === 0 ? "border-t border-stone-200/80" : ""
                } ${selected ? "bg-brand-700 text-white" : CELL[info.status]} ${
                  !clickable && info.status === "open" ? "cursor-default" : ""
                }`;
                const title = `${formatDate(d)} ${formatTime(t)}: ${
                  info.label && detailed ? info.label : (DEFAULT_LABEL[info.status] ?? info.status)
                }`;
                return clickable ? (
                  <button
                    key={d}
                    type="button"
                    className={cls}
                    title={`Book ${formatDate(d)} at ${formatTime(t)}`}
                    aria-label={`Open: ${formatDate(d)} at ${formatTime(t)}`}
                    aria-pressed={selected}
                    onClick={() => onPickSlot!(d, t)}
                  >
                    {selected && t === selection!.start ? formatTime(t) : ""}
                  </button>
                ) : (
                  <div key={d} className={cls} title={title}>
                    <span className="block truncate">{label}</span>
                  </div>
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}

function MonthGrid({
  data,
  now,
  from,
  anchor,
  selection,
  onPickDay,
  detailed,
}: Props & { data: CalendarData; now: NowInfo; from: string }) {
  const days = Array.from({ length: 42 }, (_, i) => addDays(from, i));
  const month = anchor.slice(0, 7);

  return (
    <div className="p-2 sm:p-4">
      <div className="grid grid-cols-7 gap-1 pb-1 text-center text-xs font-medium uppercase tracking-wide text-stone-500">
        {days.slice(0, 7).map((d) => (
          <div key={d}>{formatDate(d, { weekday: "short" })}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const s = daySummary(data, d, now);
          const inMonth = d.startsWith(month);
          const isToday = d === now.date;
          const isSelected = selection?.date === d;
          const available = !s.off && !s.past && s.open > 0;
          return (
            <button
              key={d}
              type="button"
              onClick={() => onPickDay?.(d)}
              className={`flex min-h-16 flex-col items-start rounded-xl border p-1.5 text-left transition sm:min-h-20 sm:p-2 ${
                isSelected
                  ? "border-brand-600 ring-2 ring-brand-200"
                  : "border-stone-200 hover:border-stone-300"
              } ${available ? "bg-white" : "bg-stone-50"} ${inMonth ? "" : "opacity-40"}`}
            >
              <span
                className={`flex size-6 items-center justify-center rounded-full text-xs font-semibold ${
                  isToday ? "bg-brand-700 text-white" : "text-stone-700"
                }`}
              >
                {parseDate(d).getUTCDate()}
              </span>
              <span className="mt-auto w-full text-[10px] leading-tight sm:text-[11px]">
                {s.past ? null : s.off ? (
                  <span className="text-stone-400">Off</span>
                ) : s.open > 0 ? (
                  <span className="font-medium text-brand-700">{s.open / 2}h open</span>
                ) : (
                  <span className="font-medium text-violet-700">Full</span>
                )}
                {(s.pending > 0 || s.confirmed > 0) && (
                  <span className="mt-0.5 flex gap-1">
                    {s.pending > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-amber-700">
                        <span className="size-1.5 rounded-full bg-amber-500" />
                        {detailed && s.pending}
                      </span>
                    )}
                    {s.confirmed > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-violet-700">
                        <span className="size-1.5 rounded-full bg-violet-500" />
                        {detailed && s.confirmed}
                      </span>
                    )}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Legend({ showSelection }: { showSelection: boolean }) {
  const items: [string, string][] = [
    ["bg-brand-100 border border-brand-200", "Open"],
    ["bg-amber-100 border border-amber-200", "Pending"],
    ["bg-violet-200 border border-violet-300", "Booked"],
    ["bg-stone-200 hatch", "Unavailable"],
    ...(showSelection ? ([["bg-brand-700", "Your selection"]] as [string, string][]) : []),
  ];
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-stone-200 px-4 py-3 text-xs text-stone-600">
      {items.map(([cls, label]) => (
        <span key={label} className="inline-flex items-center gap-1.5">
          <span className={`size-3 rounded ${cls}`} />
          {label}
        </span>
      ))}
    </div>
  );
}

"use client";

import { useState } from "react";
import { CircleCheck, LoaderCircle, MessageSquareQuote, Star } from "lucide-react";
import { Eyebrow } from "@/components/SiteChrome";
import type { Referral, Service } from "@/lib/types";

export function Stars({ rating, className = "size-4" }: { rating: number; className?: string }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          aria-hidden
          className={`${className} ${i <= rating ? "fill-amber-400 text-amber-400" : "fill-stone-200 text-stone-200"}`}
        />
      ))}
    </span>
  );
}

const empty = { name: "", neighborhood: "", serviceId: "", quote: "", rating: 5, company: "" };

export default function ReferralsSection({
  referrals,
  services,
}: {
  referrals: Referral[];
  services: Service[];
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const serviceName = (id: string | null) => services.find((s) => s.id === id)?.name;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSending(true);
    try {
      const res = await fetch("/api/referrals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return setError(json.error || "Something went wrong.");
      setDone(true);
      setForm(empty);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSending(false);
    }
  }

  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: k === "rating" ? Number(e.target.value) : e.target.value }));

  return (
    <section id="reviews" className="scroll-mt-20 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <Eyebrow>Referrals & reviews</Eyebrow>
            <h2 className="mt-4 text-4xl font-extrabold sm:text-5xl">What neighbors are saying</h2>
          </div>
          <button type="button" className="btn-secondary" onClick={() => { setOpen((o) => !o); setDone(false); }}>
            <MessageSquareQuote className="size-4" />
            {open ? "Close" : "Leave a review"}
          </button>
        </div>

        {open && (
          <div className="card mt-8 p-5 sm:p-6">
            {done ? (
              <div className="flex items-start gap-3 text-sm text-brand-900" role="status">
                <CircleCheck className="size-5 shrink-0 text-brand-700" />
                <p>
                  <strong>Thank you!</strong> Your review was received and will appear here once it&apos;s approved.
                </p>
              </div>
            ) : (
              <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="r-name">Your name</label>
                  <input id="r-name" className="field" value={form.name} onChange={set("name")} required maxLength={80} placeholder="e.g. Jamie R." />
                </div>
                <div>
                  <label className="label" htmlFor="r-hood">Neighborhood (optional)</label>
                  <input id="r-hood" className="field" value={form.neighborhood} onChange={set("neighborhood")} maxLength={80} />
                </div>
                <div>
                  <label className="label" htmlFor="r-service">Service (optional)</label>
                  <select id="r-service" className="field" value={form.serviceId} onChange={set("serviceId")}>
                    <option value="">General</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="r-rating">Rating</label>
                  <select id="r-rating" className="field" value={form.rating} onChange={set("rating")}>
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>{"★".repeat(n)} ({n})</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="r-quote">Your review or referral</label>
                  <textarea id="r-quote" rows={4} className="field resize-y" value={form.quote} onChange={set("quote")} required minLength={10} maxLength={1000} />
                </div>
                <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                  <input tabIndex={-1} autoComplete="off" value={form.company} onChange={set("company")} />
                </div>
                {error && <p className="text-sm text-rose-700 sm:col-span-2" role="alert">{error}</p>}
                <div className="sm:col-span-2">
                  <button type="submit" className="btn-primary" disabled={sending}>
                    {sending && <LoaderCircle className="size-4 animate-spin" />}
                    Submit review
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {referrals.length === 0 ? (
          <div className="card mt-8 p-8 text-center text-stone-500">
            No reviews yet. Worked with us? Be the first to leave one!
          </div>
        ) : (
          <div className="mt-8 columns-1 gap-5 sm:columns-2 lg:columns-3">
            {referrals.map((r, i) => (
              <figure key={r.id} className={`card mb-5 break-inside-avoid p-6 ${["bg-white", "bg-brand-50", "bg-lilac/60", "bg-peach/50"][i % 4]}`}>
                <Stars rating={r.rating} />
                <blockquote className="mt-3 text-[15px] leading-relaxed text-stone-700">
                  <span aria-hidden className="-mb-3 block font-display text-5xl leading-none text-brand-300">“</span>
                  {r.quote}
                </blockquote>
                <figcaption className="mt-4 text-sm">
                  <span className="font-semibold text-stone-900">{r.client_name}</span>
                  {(r.neighborhood || serviceName(r.service_id)) && (
                    <span className="text-stone-500">
                      {" · "}
                      {[r.neighborhood, serviceName(r.service_id)].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

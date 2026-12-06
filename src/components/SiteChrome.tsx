import Link from "next/link";
import { CalendarCheck, HeartHandshake, MapPin, ShieldCheck } from "lucide-react";
import { site } from "@/config/site";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/70 bg-stone-50/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
          <span className="flex size-8 items-center justify-center rounded-lg bg-brand-700 text-white">
            <HeartHandshake className="size-5" aria-hidden />
          </span>
          <span className="truncate">{site.name}</span>
        </Link>
        <nav className="flex items-center gap-1 text-sm font-medium text-stone-600">
          <a href="#services" className="hidden rounded-lg px-3 py-2 hover:bg-stone-200/60 sm:block">Services</a>
          <a href="#book" className="hidden rounded-lg px-3 py-2 hover:bg-stone-200/60 sm:block">Availability</a>
          <a href="#reviews" className="hidden rounded-lg px-3 py-2 hover:bg-stone-200/60 sm:block">Reviews</a>
          <a href="#book" className="btn-primary ml-2 px-4 py-2">Book now</a>
        </nav>
      </div>
    </header>
  );
}

export function Hero() {
  const points = [
    { icon: CalendarCheck, text: "Book online in minutes" },
    { icon: ShieldCheck, text: "Every request personally confirmed" },
    { icon: MapPin, text: `Serving ${site.serviceArea}` },
  ];
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_30rem_at_80%_-10%,var(--color-brand-100),transparent),radial-gradient(40rem_20rem_at_0%_10%,#fef3c7,transparent)]"
      />
      <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-6 sm:pt-24">
        <p className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white/70 px-3 py-1 text-xs font-semibold text-brand-800">
          <span className="size-1.5 rounded-full bg-brand-500" /> Now booking in {site.serviceArea}
        </p>
        <h1 className="mt-5 max-w-3xl text-4xl font-extrabold tracking-tight text-stone-900 sm:text-6xl">
          Trusted help for your <span className="text-brand-700">kids, pets & plants.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-stone-600">{site.tagline}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href="#book" className="btn-primary px-6 py-3 text-base">See open times</a>
          <a href="#services" className="btn-secondary px-6 py-3 text-base">View services & rates</a>
        </div>
        <ul className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm text-stone-600">
          {points.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-2">
              <Icon className="size-4 text-brand-700" aria-hidden /> {text}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-stone-200 py-10 text-sm text-stone-500">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
        <p>© {new Date().getFullYear()} {site.name}. All rights reserved.</p>
        <Link href="/admin" className="hover:text-stone-800">Owner login</Link>
      </div>
    </footer>
  );
}

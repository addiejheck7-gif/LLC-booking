import Link from "next/link";
import { Baby, CalendarCheck, Dog, HeartHandshake, MapPin, School, ShieldCheck, Sparkles, Sprout } from "lucide-react";
import { site } from "@/config/site";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 px-3 pt-3">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between rounded-full border border-white/60 bg-white/70 pl-3 pr-2 shadow-[0_8px_30px_-12px_rgb(200_24_102/0.25)] backdrop-blur-xl">
        <Link href="/" className="flex min-w-0 items-center gap-2 font-display text-[17px] font-bold tracking-tight">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-white">
            <HeartHandshake className="size-4.5" aria-hidden />
          </span>
          <span className="truncate">{site.name}</span>
        </Link>
        <nav className="flex items-center gap-1 text-sm font-medium text-stone-600">
          <a href="#services" className="hidden rounded-full px-3 py-2 hover:bg-brand-50 hover:text-brand-800 md:block">Services</a>
          <a href="#book" className="hidden rounded-full px-3 py-2 hover:bg-brand-50 hover:text-brand-800 md:block">Availability</a>
          <a href="#reviews" className="hidden rounded-full px-3 py-2 hover:bg-brand-50 hover:text-brand-800 md:block">Reviews</a>
          <a href="#book" className="btn-primary ml-1 shrink-0 px-4 py-2">Book now</a>
        </nav>
      </div>
    </header>
  );
}

/** Small pill label above section headings. */
export function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-800">
      <Sparkles className="size-3.5" aria-hidden />
      {children}
    </p>
  );
}

const FLOATERS = [
  { Icon: Baby, label: "Babysitting", bg: "bg-brand-100", fg: "text-brand-700", pos: "left-[8%] top-[6%]", r: "-6deg", delay: "0s" },
  { Icon: Dog, label: "Dog walking", bg: "bg-peach", fg: "text-orange-600", pos: "right-[4%] top-[18%]", r: "8deg", delay: "1.2s" },
  { Icon: Sprout, label: "Plant care", bg: "bg-mint", fg: "text-emerald-600", pos: "left-[2%] bottom-[14%]", r: "5deg", delay: "2.1s" },
  { Icon: School, label: "Kid pickup", bg: "bg-lilac", fg: "text-violet-600", pos: "right-[12%] bottom-[2%]", r: "-8deg", delay: "0.6s" },
];

export function Hero() {
  const points = [
    { icon: CalendarCheck, text: "Book online in minutes" },
    { icon: ShieldCheck, text: "Every request personally confirmed" },
    { icon: MapPin, text: `Serving ${site.serviceArea}` },
  ];
  return (
    <section className="relative -mt-[4.25rem] overflow-hidden pt-[4.25rem]">
      {/* Soft gradient blobs */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -right-24 -top-32 size-[34rem] rounded-full bg-brand-200/70 blur-3xl" />
        <div className="absolute -left-32 top-24 size-[26rem] rounded-full bg-peach blur-3xl" />
        <div className="absolute bottom-0 right-1/3 size-[22rem] rounded-full bg-lilac blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(rgb(200_24_102/0.08)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
      </div>

      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-16 sm:px-6 sm:pt-24 lg:grid-cols-[1.25fr_1fr]">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white/80 px-3 py-1 text-xs font-semibold text-brand-800 shadow-sm backdrop-blur">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand-400 opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2 rounded-full bg-brand-500" />
            </span>
            Now booking in {site.serviceArea}
          </p>
          <h1 className="mt-6 text-5xl font-extrabold leading-[1.02] text-stone-900 sm:text-7xl">
            Trusted help for your{" "}
            <span className="bg-gradient-to-r from-brand-500 via-brand-700 to-violet-600 bg-clip-text text-transparent">
              kids, pets & more!
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-stone-600">{site.tagline}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <a href="#book" className="btn-primary px-7 py-3.5 text-base">See open times</a>
            <a href="#services" className="btn-secondary px-7 py-3.5 text-base">Services & rates</a>
          </div>
          <ul className="mt-10 flex flex-wrap gap-2.5 text-sm text-stone-700">
            {points.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-2 rounded-full bg-white/70 px-3.5 py-1.5 ring-1 ring-brand-100 backdrop-blur">
                <Icon className="size-4 text-brand-600" aria-hidden /> {text}
              </li>
            ))}
          </ul>
        </div>

        {/* Playful icon collage */}
        <div aria-hidden className="relative mx-auto hidden aspect-square w-full max-w-md lg:block">
          <div className="absolute inset-[14%] rounded-[3rem] bg-gradient-to-br from-brand-300 via-brand-500 to-violet-500 opacity-90 [rotate:6deg]" />
          <div className="absolute inset-[14%] flex items-center justify-center rounded-[3rem] bg-white/20 ring-1 ring-white/40 backdrop-blur-sm [rotate:-3deg]">
            <HeartHandshake className="size-28 text-white drop-shadow-lg" strokeWidth={1.5} />
          </div>
          {FLOATERS.map(({ Icon, label, bg, fg, pos, r, delay }) => (
            <div
              key={label}
              className={`float absolute ${pos} flex items-center gap-2 rounded-2xl bg-white px-3 py-2 shadow-xl shadow-brand-900/10 ring-1 ring-stone-100`}
              style={{ "--r": r, animationDelay: delay } as React.CSSProperties}
            >
              <span className={`flex size-9 items-center justify-center rounded-xl ${bg} ${fg}`}>
                <Icon className="size-5" />
              </span>
              <span className="pr-1 text-sm font-semibold text-stone-800">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-brand-100 bg-white/60 py-10 text-sm text-stone-500">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
        <p className="flex items-center gap-2">
          <HeartHandshake className="size-4 text-brand-600" aria-hidden />© {new Date().getFullYear()} {site.name}. All rights reserved.
        </p>
        <Link href="/admin" className="hover:text-brand-700">Owner login</Link>
      </div>
    </footer>
  );
}

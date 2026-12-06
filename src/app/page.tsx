import { site } from "@/config/site";
import ReferralsSection from "@/components/ReferralsSection";
import ServicesAndBooking from "@/components/ServicesAndBooking";
import { Hero, SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { nowInTz } from "@/lib/dates";
import { isSupabaseConfigured, publicClient } from "@/lib/supabase";
import type { Referral, Service } from "@/lib/types";

export const dynamic = "force-dynamic";

async function loadContent(): Promise<{ services: Service[]; referrals: Referral[]; error: string | null }> {
  if (!isSupabaseConfigured()) {
    return {
      services: [],
      referrals: [],
      error: "Supabase isn't configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your environment.",
    };
  }
  try {
    const sb = publicClient();
    const [services, referrals] = await Promise.all([
      sb.from("services").select("*").eq("active", true).order("sort_order"),
      sb.from("referrals").select("*").eq("approved", true).order("created_at", { ascending: false }).limit(30),
    ]);
    if (services.error) throw services.error;
    if (referrals.error) throw referrals.error;
    return {
      services: (services.data as Service[]).map((s) => ({ ...s, rate: Number(s.rate) })),
      referrals: referrals.data as Referral[],
      error: null,
    };
  } catch (err) {
    console.error("[home] load", err);
    return {
      services: [],
      referrals: [],
      error: "Couldn't load data from Supabase. Did you run supabase/schema.sql in the SQL Editor?",
    };
  }
}

export default async function HomePage() {
  const { services, referrals, error } = await loadContent();
  const today = nowInTz(site.timezone).date;

  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        {error && (
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
              <strong>Setup needed:</strong> {error}
            </p>
          </div>
        )}
        <ServicesAndBooking services={services} initialDate={today} />
        <ReferralsSection referrals={referrals} services={services} />
      </main>
      <SiteFooter />
    </>
  );
}

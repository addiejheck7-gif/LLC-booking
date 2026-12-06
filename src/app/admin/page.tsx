import type { Metadata } from "next";
import { site } from "@/config/site";
import AdminDashboard from "@/components/admin/AdminDashboard";
import LoginForm from "@/components/admin/LoginForm";
import { isAdmin } from "@/lib/auth";
import { addDays, hhmm, nowInTz } from "@/lib/dates";
import { adminClient } from "@/lib/supabase-admin";
import type { AvailabilityRule, BlockedTime, Booking, Referral, Service } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: `Admin | ${site.name}`,
  robots: { index: false, follow: false },
};

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg items-center px-4">
      <div className="card w-full p-6 text-sm text-stone-700">{children}</div>
    </main>
  );
}

export default async function AdminPage() {
  if (!process.env.ADMIN_PASSWORD) {
    return (
      <Notice>
        <h1 className="text-lg font-semibold">Admin is not configured</h1>
        <p className="mt-2">Set the <code>ADMIN_PASSWORD</code> environment variable and restart/redeploy.</p>
      </Notice>
    );
  }
  if (!(await isAdmin())) return <LoginForm businessName={site.name} />;

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return (
      <Notice>
        <h1 className="text-lg font-semibold">Missing Supabase keys</h1>
        <p className="mt-2">
          Set <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>SUPABASE_SERVICE_ROLE_KEY</code> so the dashboard can read
          bookings.
        </p>
      </Notice>
    );
  }

  const now = nowInTz(site.timezone);
  const sb = adminClient();
  const [bookings, rules, blocks, services, referrals] = await Promise.all([
    sb.from("bookings").select("*").gte("booking_date", addDays(now.date, -60)).order("booking_date").order("start_time"),
    sb.from("availability_rules").select("*").order("weekday").order("start_time"),
    sb.from("blocked_times").select("*").gte("block_date", addDays(now.date, -60)).order("block_date"),
    sb.from("services").select("*").order("sort_order"),
    sb.from("referrals").select("*").order("created_at", { ascending: false }),
  ]);

  const firstError = [bookings, rules, blocks, services, referrals].find((r) => r.error)?.error;
  if (firstError) {
    return (
      <Notice>
        <h1 className="text-lg font-semibold">Couldn&apos;t load data</h1>
        <p className="mt-2">{firstError.message}</p>
        <p className="mt-2 text-stone-500">Check that supabase/schema.sql was run and the service-role key is correct.</p>
      </Notice>
    );
  }

  return (
    <AdminDashboard
      businessName={site.name}
      now={now}
      bookings={(bookings.data as Booking[]).map((b) => ({ ...b, start_time: hhmm(b.start_time)!, end_time: hhmm(b.end_time)! }))}
      rules={(rules.data as AvailabilityRule[]).map((r) => ({ ...r, start_time: hhmm(r.start_time)!, end_time: hhmm(r.end_time)! }))}
      blocks={(blocks.data as BlockedTime[]).map((b) => ({ ...b, start_time: hhmm(b.start_time), end_time: hhmm(b.end_time) }))}
      services={(services.data as Service[]).map((s) => ({ ...s, rate: Number(s.rate) }))}
      referrals={referrals.data as Referral[]}
    />
  );
}

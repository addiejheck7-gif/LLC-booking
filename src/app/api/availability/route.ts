import { NextResponse } from "next/server";
import { site } from "@/config/site";
import { fetchCalendarData } from "@/lib/calendar";
import { isValidDate, nowInTz, parseDate } from "@/lib/dates";
import { isSupabaseConfigured, publicClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/** GET /api/availability?from=YYYY-MM-DD&to=YYYY-MM-DD
 *  Open hours + busy/blocked times only. No client details. */
export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";
  if (!isValidDate(from) || !isValidDate(to) || to < from) {
    return NextResponse.json({ error: "Invalid date range." }, { status: 400 });
  }
  const days = (parseDate(to).getTime() - parseDate(from).getTime()) / 86_400_000;
  if (days > 62) {
    return NextResponse.json({ error: "Date range too large." }, { status: 400 });
  }

  try {
    const data = await fetchCalendarData(publicClient(), from, to);
    return NextResponse.json(
      { ...data, now: nowInTz(site.timezone) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[availability]", err);
    return NextResponse.json({ error: "Could not load availability." }, { status: 500 });
  }
}

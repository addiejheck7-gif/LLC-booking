import { NextResponse } from "next/server";
import { isSupabaseConfigured, publicClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** POST /api/referrals: submit a review. Hidden until approved in /admin. */
export async function POST(req: Request) {
  if (!isSupabaseConfigured()) return bad("Reviews are not configured yet.", 503);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return bad("Invalid request.");
  }
  if (str(body.company, 100)) return NextResponse.json({ ok: true }, { status: 201 });

  const name = str(body.name, 80);
  const neighborhood = str(body.neighborhood, 80);
  const serviceId = str(body.serviceId, 50);
  const quote = str(body.quote, 1000);
  const rating = Math.round(Number(body.rating));

  if (!name) return bad("Please enter your name.");
  if (quote.length < 10) return bad("Please write at least a sentence or two.");
  if (!(rating >= 1 && rating <= 5)) return bad("Please choose a rating from 1 to 5.");

  const { error } = await publicClient().from("referrals").insert({
    client_name: name,
    neighborhood: neighborhood || null,
    service_id: serviceId || null,
    quote,
    rating,
    approved: false,
  });
  if (error) {
    console.error("[referrals] insert", error);
    return bad("Could not save your review. Please try again.", 500);
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}

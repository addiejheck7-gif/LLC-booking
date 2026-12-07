import "server-only";
import { headers } from "next/headers";
import { Resend } from "resend";
import { site } from "@/config/site";
import { formatDate, formatRange, toMinutes } from "./dates";
import { money } from "./format";
import type { RateUnit } from "./types";

/** Everything an email needs to describe a booking. */
export interface BookingEmailInput {
  serviceName: string;
  rate: number;
  rateUnit: RateUnit;
  date: string; // YYYY-MM-DD
  start: string; // HH:MM
  end: string; // HH:MM
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
}

export type CustomerEmailKind = "received" | "confirmed" | "declined" | "cancelled";

export interface EmailResult {
  sent: boolean;
  error?: string;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const PINK = "#c81866";

/** Public site URL: env var first, then Netlify's URL, then the current request's host. */
export async function siteOrigin(): Promise<string> {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL || process.env.URL;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export function estimateText(b: Pick<BookingEmailInput, "rate" | "rateUnit" | "start" | "end">): string {
  if (b.rateUnit === "visit") return `${money(b.rate)} (per visit)`;
  const hours = (toMinutes(b.end) - toMinutes(b.start)) / 60;
  const total = Math.round(b.rate * hours * 100) / 100;
  return `${money(total)} (${hours} hr × ${money(b.rate)}/hr)`;
}

function whenLong(b: Pick<BookingEmailInput, "date" | "start" | "end">) {
  return `${formatDate(b.date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}, ${formatRange(b.start, b.end)}`;
}

function whenShort(b: Pick<BookingEmailInput, "date" | "start" | "end">) {
  return `${formatDate(b.date)}, ${formatRange(b.start, b.end)}`;
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] || "there";

function detailsTable(rows: [string, string][]) {
  return `<table style="border-collapse:collapse;width:100%;font-size:14px;margin:8px 0 4px">
    ${rows
      .map(
        ([k, v]) => `<tr>
          <td style="padding:8px 14px 8px 0;color:#78716c;vertical-align:top;white-space:nowrap">${esc(k)}</td>
          <td style="padding:8px 0;color:#1c1917;white-space:pre-wrap">${esc(v)}</td></tr>`,
      )
      .join("")}
  </table>`;
}

function button(href: string, label: string) {
  return `<p style="margin:24px 0 8px">
    <a href="${esc(href)}" style="background:${PINK};color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:600;display:inline-block">${esc(label)}</a>
  </p>`;
}

/** Shared HTML shell so every email looks the same. */
function layout(opts: { heading: string; intro: string; body: string; footer?: string }) {
  return `<!doctype html><html><body style="margin:0;background:#fff8fb">
  <div style="font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;padding:28px 20px;color:#1c1917">
    <p style="margin:0 0 18px;font-weight:700;color:${PINK}">${esc(site.name)}</p>
    <div style="background:#fff;border:1px solid #ffe1ef;border-radius:20px;padding:24px">
      <h1 style="margin:0 0 8px;font-size:22px;line-height:1.25">${esc(opts.heading)}</h1>
      <p style="margin:0 0 12px;color:#44403c;line-height:1.55">${opts.intro}</p>
      ${opts.body}
    </div>
    ${opts.footer ? `<p style="font-size:12px;color:#a8a29e;line-height:1.5;margin:16px 4px 0">${opts.footer}</p>` : ""}
  </div></body></html>`;
}

async function send(opts: {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  tag: string;
}): Promise<EmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn(`[email:${opts.tag}] RESEND_API_KEY not set; skipping.`);
    return { sent: false, error: "Email is not configured (RESEND_API_KEY missing)." };
  }
  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || `${site.name} <onboarding@resend.dev>`,
      to: [opts.to],
      replyTo: opts.replyTo,
      subject: opts.subject,
      html: opts.html,
      text: opts.text,
    });
    if (error) {
      console.error(`[email:${opts.tag}] Resend error:`, error);
      return { sent: false, error: error.message };
    }
    return { sent: true };
  } catch (err) {
    console.error(`[email:${opts.tag}] Failed to send:`, err);
    return { sent: false, error: err instanceof Error ? err.message : "Unknown error" };
  }
}

/* ------------------------------------------------------------------ */
/* Owner: new request alert                                            */
/* ------------------------------------------------------------------ */

export async function sendNewBookingEmail(b: BookingEmailInput, adminUrl: string): Promise<EmailResult> {
  const to = process.env.OWNER_EMAIL;
  if (!to) {
    console.warn("[email:owner] OWNER_EMAIL not set; skipping.");
    return { sent: false, error: "OWNER_EMAIL not set" };
  }
  const rows: [string, string][] = [
    ["Service", `${b.serviceName} (${money(b.rate)} / ${b.rateUnit})`],
    ["When", whenLong(b)],
    ["Estimate", estimateText(b)],
    ["Name", b.name],
    ["Phone", b.phone],
    ["Email", b.email],
    ["Address", b.address],
    ["Notes", b.notes || "-"],
  ];
  return send({
    tag: "owner",
    to,
    replyTo: b.email,
    subject: `New booking request: ${b.serviceName}, ${whenShort(b)}`,
    html: layout({
      heading: "New booking request",
      intro: `${esc(b.serviceName)} &middot; ${esc(whenLong(b))}`,
      body: detailsTable(rows) + button(adminUrl, "Open dashboard to confirm or decline"),
      footer:
        'This time slot is held as "pending" until you respond. The client was sent a "request received" email. Reply to this email to contact the client directly.',
    }),
    text: ["New booking request", "", ...rows.map(([k, v]) => `${k}: ${v}`), "", `Confirm or decline: ${adminUrl}`].join("\n"),
  });
}

/* ------------------------------------------------------------------ */
/* Customer emails                                                     */
/* ------------------------------------------------------------------ */

export async function sendCustomerEmail(
  kind: CustomerEmailKind,
  b: BookingEmailInput,
  origin: string,
): Promise<EmailResult> {
  const hi = `Hi ${esc(firstName(b.name))},`;
  const bookUrl = `${origin}/#book`;
  const replyTo = process.env.OWNER_EMAIL || undefined;
  const sign = `— ${site.name}`;

  const fullRows: [string, string][] = [
    ["Service", b.serviceName],
    ["When", whenLong(b)],
    ["Address", b.address],
    ["Estimated price", estimateText(b)],
    ...(b.notes ? ([["Your notes", b.notes]] as [string, string][]) : []),
  ];
  const shortRows: [string, string][] = [
    ["Service", b.serviceName],
    ["When", whenLong(b)],
  ];
  const replyNote = "Questions or changes? Just reply to this email.";

  let subject: string;
  let heading: string;
  let intro: string;
  let body: string;
  let textLines: string[];

  switch (kind) {
    case "received":
      subject = `We got your request: ${b.serviceName}, ${whenShort(b)}`;
      heading = "Request received!";
      intro = `${hi} thanks for booking with us. Your time is <strong>held as pending</strong> and you'll get another email as soon as it's confirmed.`;
      body = detailsTable(fullRows) + `<p style="margin:16px 0 0;color:#57534e;font-size:14px">${replyNote}</p>`;
      textLines = [
        `Hi ${firstName(b.name)}, thanks for booking with us.`,
        "Your time is held as pending. You'll get another email as soon as it's confirmed.",
        "",
        ...fullRows.map(([k, v]) => `${k}: ${v}`),
        "",
        replyNote,
      ];
      break;

    case "confirmed":
      subject = `You're booked! ${b.serviceName}, ${whenShort(b)}`;
      heading = "Your booking is confirmed ✓";
      intro = `${hi} great news: your booking is <strong>confirmed</strong>. Here are the details:`;
      body = detailsTable(fullRows) + `<p style="margin:16px 0 0;color:#57534e;font-size:14px">Need to change or cancel? Just reply to this email.</p>`;
      textLines = [
        `Hi ${firstName(b.name)}, great news: your booking is confirmed.`,
        "",
        ...fullRows.map(([k, v]) => `${k}: ${v}`),
        "",
        "Need to change or cancel? Just reply to this email.",
      ];
      break;

    case "declined":
      subject = `About your request: ${b.serviceName}, ${whenShort(b)}`;
      heading = "Sorry, we can't make that time";
      intro = `${hi} unfortunately we're not able to take your request below. We're sorry about that! Please pick another open time and we'll do our best to fit you in.`;
      body = detailsTable(shortRows) + button(bookUrl, "Pick another time");
      textLines = [
        `Hi ${firstName(b.name)}, unfortunately we're not able to take your request:`,
        "",
        ...shortRows.map(([k, v]) => `${k}: ${v}`),
        "",
        `Please pick another open time: ${bookUrl}`,
      ];
      break;

    case "cancelled":
      subject = `Booking cancelled: ${b.serviceName}, ${whenShort(b)}`;
      heading = "Your booking has been cancelled";
      intro = `${hi} your booking below has been <strong>cancelled</strong>. We're sorry for any inconvenience. You're welcome to book another time.`;
      body = detailsTable(shortRows) + button(bookUrl, "Book another time");
      textLines = [
        `Hi ${firstName(b.name)}, your booking has been cancelled:`,
        "",
        ...shortRows.map(([k, v]) => `${k}: ${v}`),
        "",
        `Book another time: ${bookUrl}`,
      ];
      break;
  }

  return send({
    tag: `customer:${kind}`,
    to: b.email,
    replyTo,
    subject,
    html: layout({ heading, intro, body: body + `<p style="margin:20px 0 0;color:#44403c">${esc(sign)}</p>`, footer: `You received this email because you requested a booking with ${esc(site.name)}.` }),
    text: [...textLines, "", sign].join("\n"),
  });
}

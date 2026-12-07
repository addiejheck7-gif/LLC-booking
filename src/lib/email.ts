import "server-only";
import { Resend } from "resend";
import { site } from "@/config/site";
import { formatDate, formatRange } from "./dates";

export interface BookingEmailInput {
  serviceName: string;
  rateText: string;
  date: string;
  start: string;
  end: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function sendNewBookingEmail(
  b: BookingEmailInput,
  adminUrl: string,
): Promise<{ sent: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.OWNER_EMAIL;
  if (!apiKey || !to) {
    console.warn("[email] RESEND_API_KEY or OWNER_EMAIL not set; skipping notification.");
    return { sent: false, error: "Email not configured" };
  }

  const when = `${formatDate(b.date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}, ${formatRange(b.start, b.end)}`;
  const rows: [string, string][] = [
    ["Service", `${b.serviceName} (${b.rateText})`],
    ["When", when],
    ["Name", b.name],
    ["Phone", b.phone],
    ["Email", b.email],
    ["Address / neighborhood", b.address],
    ["Notes", b.notes || "-"],
  ];

  const html = `
  <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;color:#1c1917">
    <h2 style="margin:0 0 4px">New booking request</h2>
    <p style="margin:0 0 16px;color:#57534e">${esc(b.serviceName)} &middot; ${esc(when)}</p>
    <table style="border-collapse:collapse;width:100%;font-size:14px">
      ${rows
        .map(
          ([k, v]) => `<tr>
            <td style="padding:8px 12px 8px 0;color:#78716c;vertical-align:top;white-space:nowrap">${esc(k)}</td>
            <td style="padding:8px 0;white-space:pre-wrap">${esc(v)}</td></tr>`,
        )
        .join("")}
    </table>
    <p style="margin:24px 0">
      <a href="${esc(adminUrl)}" style="background:#c81866;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:600">
        Open dashboard to confirm or decline
      </a>
    </p>
    <p style="font-size:12px;color:#a8a29e">This time slot is held as "pending" until you respond. Reply to this email to contact the client directly.</p>
  </div>`;

  const text = [
    "New booking request",
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    `Confirm or decline: ${adminUrl}`,
  ].join("\n");

  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || `${site.name} <onboarding@resend.dev>`,
      to: [to],
      replyTo: b.email,
      subject: `New booking request: ${b.serviceName}, ${formatDate(b.date)} ${formatRange(b.start, b.end)}`,
      html,
      text,
    });
    if (error) {
      console.error("[email] Resend error:", error);
      return { sent: false, error: error.message };
    }
    return { sent: true };
  } catch (err) {
    console.error("[email] Failed to send:", err);
    return { sent: false, error: err instanceof Error ? err.message : "Unknown error" };
  }
}

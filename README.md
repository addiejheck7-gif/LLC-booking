# Local Services Booking Site

A single-page booking site for babysitting, dog walking, plant watering and kid pickup.
Built with Next.js (App Router), Tailwind CSS, Supabase and Resend. Deploys to Netlify.

- **Public page (`/`)**: services and rates, a live week/month availability calendar, a booking form and referrals/reviews.
- **Owner dashboard (`/admin`)**: password-protected. Confirm or decline bookings, set weekly hours, block off personal time, edit rates and approve referrals.

---

## 1. Set up Supabase

1. Create a project at [supabase.com](https://supabase.com) (the free tier is enough).
2. In the left sidebar open **SQL Editor**, then click **New query**.
3. Open [`supabase/schema.sql`](supabase/schema.sql), copy **the whole file**, paste it into the editor and click **Run**.
   You should see "Success. No rows returned". The file is safe to run again.
4. Check that it worked: open **Table Editor**. You should see `services` (4 rows), `availability_rules` (Mon–Sat hours),
   `blocked_times`, `bookings` and `referrals`.
5. Go to **Project Settings → API Keys** (or **Settings → API**) and copy:
   - the **Project URL**, for `NEXT_PUBLIC_SUPABASE_URL`
   - the **anon** or **publishable** key, for `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - the **service_role** or **secret** key, for `SUPABASE_SERVICE_ROLE_KEY` (server only; keep it private)

### What the security rules allow

| Who | Can do |
| --- | --- |
| Public visitors (anon key) | Read services, weekly hours and **approved** referrals. Read busy/blocked **times only** through `get_busy_slots()` and `get_blocked_times()`. Insert bookings (forced to `pending`) and referrals (forced to unapproved). |
| Public visitors **cannot** | Read, edit or delete any booking, see names, phones, emails, addresses or notes, see your private time-off notes, or approve their own review. |
| `/admin` (service-role key, server only) | Everything. It is used only after the admin password check. |

The database itself prevents double-booking with an exclusion constraint: two `pending` or `confirmed` bookings can
never overlap, even if two people submit at the same moment. A trigger also rejects bookings outside your hours or
inside blocked time. Declining or cancelling a booking frees the slot right away.

## 2. Set up Resend (emails)

The site sends these emails:

| Email | Sent to | When |
| --- | --- | --- |
| New booking request (all client details + link to `/admin`) | You (`OWNER_EMAIL`) | A client submits a request |
| Request received (pending) | Client | A client submits a request |
| Booking confirmed (service, date/time, address, estimated price) | Client | You click **Confirm** |
| Sorry, we can't make that time (+ "Pick another time" link) | Client | You click **Decline** |
| Booking cancelled (+ "Book another time" link) | Client | You click **Cancel booking** |

Replies to client emails go to `OWNER_EMAIL`; replies to your alerts go to the client.
After Confirm/Decline/Cancel, the dashboard tells you whether the client was emailed. An email
problem never blocks a booking or a status change.

1. Sign up at [resend.com](https://resend.com) and create an API key, for `RESEND_API_KEY`.
2. Set `OWNER_EMAIL` to the address that should receive booking alerts.
3. **Verify a domain so clients receive emails.** Until you do, Resend's test sender
   (`onboarding@resend.dev`) **only delivers to the email you signed up to Resend with**: you'll get your
   alerts, but client emails will fail (the dashboard will say so). To fix it:
   - In Resend go to **Domains → Add domain** and add the DNS records it shows at your domain registrar.
   - Once it shows **Verified**, set `RESEND_FROM_EMAIL="Neighborly Hands <bookings@yourdomain.com>"`
     in `.env.local` and in Netlify, then redeploy.
   - Before that, you can test client emails by booking with your own Resend sign-up email as the client.

## 3. Run it locally

Requires Node.js 20.9 or newer.

```bash
npm install
```

```bash
cp .env.example .env.local
```

Fill in `.env.local` with your values, then start the dev server:

```bash
npm run dev
```

Open http://localhost:3000.

### Test checklist

1. **Calendar**: open-hours slots are pink. Switch between Week and Month.
2. **Book**: click a pink slot, fill in the form and submit. You should see "Request sent!", and the slot turns
   yellow (**Pending**).
3. **Email**: check `OWNER_EMAIL` for the alert, and the client address for the "Request received" email.
   If nothing arrives, look in the terminal for an `[email]` line explaining why.
4. **Double-booking**: try booking the same time again. It no longer shows as open, and a forced request is rejected.
5. **Admin**: go to http://localhost:3000/admin and log in with `ADMIN_PASSWORD`. Click **Confirm** and the public
   calendar shows **Booked** and the client gets a confirmation email. Click **Decline** and the slot opens up
   again and the client is emailed.
6. **Hours & time off**: change your weekly hours or block a date, then reload `/` to see it.
7. **Rates**: change a rate and save. The public card and booking form update.
8. **Referrals**: submit a review on `/`. It appears in `/admin → Referrals` as "Awaiting approval" and is only
   shown publicly after you click **Approve**.

## 4. Deploy to Netlify

1. Push this folder to a GitHub repository.
2. In Netlify: **Add new site → Import an existing project**, then pick the repo. The build settings come from
   `netlify.toml` (`npm run build`, the `@netlify/plugin-nextjs` runtime, Node 22).
3. Under **Site configuration → Environment variables**, add every variable from `.env.example`.
   Set `NEXT_PUBLIC_SITE_URL` to your live URL, e.g. `https://your-site.netlify.app`.
4. Deploy. Variables starting with `NEXT_PUBLIC_` are baked in at build time, so **redeploy after changing them**.

## Customizing

- Business name, service area and time zone: set the `NEXT_PUBLIC_BUSINESS_*` / `NEXT_PUBLIC_SERVICE_AREA`
  variables, or edit `src/config/site.ts`. That file also sets the booking window (90 days ahead) and
  the minimum same-day notice (60 minutes).
- Hero text: `src/components/SiteChrome.tsx`.
- Brand colors (pink) and pastel accents: the `--color-brand-*` and pastel values in `src/app/globals.css`.
- Fonts: Bricolage Grotesque (headings) and Plus Jakarta Sans (text), installed from npm and imported in `src/app/layout.tsx`.
- Bookings use 30-minute slots (`SLOT` in `src/lib/slots.ts`).

## Project layout

```
supabase/schema.sql             Tables, RLS policies, functions, seed data
src/app/page.tsx                Public single page
src/app/admin/                  Dashboard page + server actions (each checks the admin cookie)
src/app/api/availability        Public calendar data (times only)
src/app/api/bookings            Validates, inserts, emails the owner via Resend
src/app/api/referrals           Public review submission
src/components/                 Calendar, booking form, referrals, admin panels
src/lib/                        Slot logic, dates, Supabase clients, auth, email
```

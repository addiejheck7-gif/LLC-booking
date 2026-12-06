-- =====================================================================
--  Local services booking site: database schema + Row Level Security
--  Paste this whole file into Supabase > SQL Editor > New query > Run.
--  It is safe to re-run: it drops and recreates policies/functions,
--  and only inserts seed rows that don't exist yet.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

-- Services and their editable rates
create table if not exists public.services (
  id          text primary key,                       -- e.g. 'dog-walking'
  name        text not null,
  description text not null default '',
  rate        numeric(10,2) not null default 0 check (rate >= 0),
  rate_unit   text not null default 'hour' check (rate_unit in ('hour', 'visit')),
  sort_order  int  not null default 0,
  active      boolean not null default true,
  updated_at  timestamptz not null default now()
);

-- Weekly recurring open hours (0 = Sunday ... 6 = Saturday).
-- Times are local to your business time zone.
create table if not exists public.availability_rules (
  id          uuid primary key default gen_random_uuid(),
  weekday     smallint not null check (weekday between 0 and 6),
  start_time  time not null,
  end_time    time not null,
  created_at  timestamptz not null default now(),
  check (end_time > start_time)
);

-- Personal days off / blocked time. start_time & end_time NULL = whole day.
create table if not exists public.blocked_times (
  id          uuid primary key default gen_random_uuid(),
  block_date  date not null,
  start_time  time,
  end_time    time,
  reason      text,                                    -- private, never exposed publicly
  created_at  timestamptz not null default now(),
  check (
    (start_time is null and end_time is null)
    or (start_time is not null and end_time is not null and end_time > start_time)
  )
);

-- Booking requests
create table if not exists public.bookings (
  id            uuid primary key default gen_random_uuid(),
  service_id    text not null references public.services(id),
  booking_date  date not null,
  start_time    time not null,
  end_time      time not null,
  status        text not null default 'pending'
                check (status in ('pending', 'confirmed', 'declined', 'cancelled')),
  client_name   text not null check (char_length(client_name) between 1 and 100),
  phone         text not null check (char_length(phone) between 7 and 30),
  email         text not null check (char_length(email) between 3 and 200),
  address       text not null check (char_length(address) between 1 and 200),
  notes         text check (char_length(notes) <= 2000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (end_time > start_time),
  -- Database-level double-booking guard: no two pending/confirmed bookings
  -- may overlap in time. Declined/cancelled bookings free the slot.
  constraint bookings_no_overlap exclude using gist (
    tsrange(booking_date + start_time, booking_date + end_time, '[)') with &&
  ) where (status in ('pending', 'confirmed'))
);

create index if not exists bookings_date_idx on public.bookings (booking_date);
create index if not exists blocked_times_date_idx on public.blocked_times (block_date);

-- Referrals / testimonials
create table if not exists public.referrals (
  id            uuid primary key default gen_random_uuid(),
  client_name   text not null check (char_length(client_name) between 1 and 80),
  neighborhood  text check (char_length(neighborhood) <= 80),
  service_id    text references public.services(id) on delete set null,
  quote         text not null check (char_length(quote) between 10 and 1000),
  rating        smallint not null default 5 check (rating between 1 and 5),
  approved      boolean not null default false,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------

-- Keep updated_at fresh
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists services_touch on public.services;
create trigger services_touch before update on public.services
  for each row execute function public.touch_updated_at();

drop trigger if exists bookings_touch on public.bookings;
create trigger bookings_touch before update on public.bookings
  for each row execute function public.touch_updated_at();

-- New bookings must fall inside one of your open-hour windows and must not
-- touch a blocked period (enforced even if someone bypasses the website).
create or replace function public.enforce_booking_rules()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from public.availability_rules r
    where r.weekday = extract(dow from new.booking_date)::int
      and r.start_time <= new.start_time
      and r.end_time   >= new.end_time
  ) then
    raise exception 'That time is outside of available hours.' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.blocked_times b
    where b.block_date = new.booking_date
      and (b.start_time is null
           or (b.start_time < new.end_time and b.end_time > new.start_time))
  ) then
    raise exception 'That time is not available.' using errcode = 'P0001';
  end if;

  return new;
end $$;

drop trigger if exists bookings_enforce_rules on public.bookings;
create trigger bookings_enforce_rules before insert on public.bookings
  for each row execute function public.enforce_booking_rules();

-- ---------------------------------------------------------------------
-- Public, privacy-safe read functions
-- These run as the table owner (SECURITY DEFINER) but only return
-- dates/times/status: never names, phones, emails, addresses or notes.
-- ---------------------------------------------------------------------

create or replace function public.get_busy_slots(p_from date, p_to date)
returns table (booking_date date, start_time time, end_time time, status text)
language sql stable security definer set search_path = public as $$
  select b.booking_date, b.start_time, b.end_time, b.status
  from public.bookings b
  where b.status in ('pending', 'confirmed')
    and b.booking_date between p_from and p_to
    and p_to - p_from <= 100
  order by b.booking_date, b.start_time;
$$;

create or replace function public.get_blocked_times(p_from date, p_to date)
returns table (block_date date, start_time time, end_time time)
language sql stable security definer set search_path = public as $$
  select b.block_date, b.start_time, b.end_time
  from public.blocked_times b
  where b.block_date between p_from and p_to
    and p_to - p_from <= 100
  order by b.block_date, b.start_time nulls first;
$$;

revoke all on function public.get_busy_slots(date, date) from public;
revoke all on function public.get_blocked_times(date, date) from public;
grant execute on function public.get_busy_slots(date, date) to anon, authenticated, service_role;
grant execute on function public.get_blocked_times(date, date) to anon, authenticated, service_role;
revoke all on function public.enforce_booking_rules() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Row Level Security
-- The anon key (used by public visitors) can:
--   * read services, weekly hours and APPROVED referrals
--   * insert a booking (status forced to 'pending')
--   * insert a referral (approved forced to false)
-- It can NOT read, update or delete bookings or blocked_times directly.
-- Your /admin dashboard uses the server-only service-role key, which
-- bypasses RLS.
-- ---------------------------------------------------------------------

alter table public.services           enable row level security;
alter table public.availability_rules enable row level security;
alter table public.blocked_times      enable row level security;
alter table public.bookings           enable row level security;
alter table public.referrals          enable row level security;

-- Explicit table privileges (RLS policies below further restrict rows)
grant usage on schema public to anon, authenticated, service_role;
revoke all on public.services, public.availability_rules, public.blocked_times,
              public.bookings, public.referrals from anon, authenticated;
grant select on public.services, public.availability_rules to anon, authenticated;
grant insert on public.bookings to anon, authenticated;
grant select, insert on public.referrals to anon, authenticated;
grant all on public.services, public.availability_rules, public.blocked_times,
             public.bookings, public.referrals to service_role;

-- services: anyone can read
drop policy if exists "Public can read services" on public.services;
create policy "Public can read services" on public.services
  for select to anon, authenticated using (true);

-- availability_rules: anyone can read weekly hours
drop policy if exists "Public can read weekly hours" on public.availability_rules;
create policy "Public can read weekly hours" on public.availability_rules
  for select to anon, authenticated using (true);

-- blocked_times: no public policies (read only via get_blocked_times())

-- bookings: public may only create pending requests; no public reads
drop policy if exists "Public can request bookings" on public.bookings;
create policy "Public can request bookings" on public.bookings
  for insert to anon, authenticated
  with check (
    status = 'pending'
    and booking_date >= current_date - 1
    and booking_date <= current_date + 366
  );

-- referrals: public sees approved ones and may submit new (unapproved) ones
drop policy if exists "Public can read approved referrals" on public.referrals;
create policy "Public can read approved referrals" on public.referrals
  for select to anon, authenticated using (approved = true);

drop policy if exists "Public can submit referrals" on public.referrals;
create policy "Public can submit referrals" on public.referrals
  for insert to anon, authenticated with check (approved = false);

-- ---------------------------------------------------------------------
-- Seed data (edit rates & hours later in /admin)
-- ---------------------------------------------------------------------

insert into public.services (id, name, description, rate, rate_unit, sort_order) values
  ('babysitting',    'Babysitting',
   'Attentive, engaged care for kids of all ages: games, homework help, meals and bedtime routines.',
   20, 'hour', 1),
  ('dog-walking',    'Dog Walking',
   'Neighborhood walks with fresh water, a towel-off for muddy paws, and a quick update after every visit.',
   18, 'visit', 2),
  ('plant-watering', 'Plant Watering',
   'Watering and a health check for your indoor and outdoor plants while you are away.',
   15, 'visit', 3),
  ('kid-pickup',     'Kid Pickup',
   'Reliable pickup from school, practice or activities, with a heads-up text when we are on the way home.',
   18, 'visit', 4)
on conflict (id) do nothing;

-- Default hours: Mon-Fri 8am-6pm, Sat 9am-2pm (only if no hours exist yet)
insert into public.availability_rules (weekday, start_time, end_time)
select v.weekday, v.start_time, v.end_time
from (values
  (1::smallint, '08:00'::time, '18:00'::time),
  (2::smallint, '08:00'::time, '18:00'::time),
  (3::smallint, '08:00'::time, '18:00'::time),
  (4::smallint, '08:00'::time, '18:00'::time),
  (5::smallint, '08:00'::time, '18:00'::time),
  (6::smallint, '09:00'::time, '14:00'::time)
) as v(weekday, start_time, end_time)
where not exists (select 1 from public.availability_rules);

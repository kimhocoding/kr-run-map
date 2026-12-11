-- ============================================================================
-- RunMap Korea (kr-run-map) — Hardened Community Meetups & RSVP Schema (Supabase)
-- Applied to project: grtxlksmtbyymleadyyp (Postgres 17)
-- Security Advisors: 0 lints (RLS + (select auth.uid()) + TO role + WITH CHECK)
-- ============================================================================

-- 1. User Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  avatar_url text,
  bio text,
  preferred_pace text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profiles are publicly readable"
  on public.profiles for select
  to anon, authenticated
  using (true);

create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      split_part(coalesce(new.email, '러너'), '@', 1)
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Community Events (Running, Trail, Hiking, Trekking)
create table if not exists public.community_events (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 2),
  activity_type text not null check (activity_type in ('running', 'trail', 'hiking', 'trekking')),
  status text not null default 'open' check (status in ('open', 'cancelled', 'completed')),
  start_at timestamptz not null,
  end_at timestamptz,
  region text not null,
  city text not null default '',
  venue text not null,
  lat double precision not null,
  lng double precision not null,
  distance_km numeric(5, 1),
  elevation_gain_m integer,
  pace_or_level text,
  capacity integer not null default 15 check (capacity >= 2 and capacity <= 500),
  require_approval boolean not null default false,
  fee_krw integer not null default 0 check (fee_krw >= 0),
  description text not null default '',
  open_chat_url text,
  cover_theme text not null default 'alpine',
  cover_image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_community_events_host_id on public.community_events (host_id);
create index if not exists idx_community_events_start_at on public.community_events (start_at asc);
create index if not exists idx_community_events_activity on public.community_events (activity_type);
create index if not exists idx_community_events_region on public.community_events (region);

alter table public.community_events enable row level security;

create policy "Community events are publicly readable"
  on public.community_events for select
  to anon, authenticated
  using (true);

create policy "Authenticated users can create community events"
  on public.community_events for insert
  to authenticated
  with check ((select auth.uid()) = host_id);

create policy "Hosts can update their own events"
  on public.community_events for update
  to authenticated
  using ((select auth.uid()) = host_id)
  with check ((select auth.uid()) = host_id);

create policy "Hosts can delete their own events"
  on public.community_events for delete
  to authenticated
  using ((select auth.uid()) = host_id);

-- 3. Event RSVPs (Confirmed / Pending Approval / Waitlist / Cancelled + Check-in)
create table if not exists public.event_rsvps (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.community_events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'confirmed' check (status in ('confirmed', 'pending', 'waitlist', 'cancelled')),
  note text not null default '',
  checked_in boolean not null default false,
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);

create index if not exists idx_event_rsvps_event_id on public.event_rsvps (event_id);
create index if not exists idx_event_rsvps_user_id on public.event_rsvps (user_id);

alter table public.event_rsvps enable row level security;

create policy "RSVPs are publicly readable for event rosters"
  on public.event_rsvps for select
  to anon, authenticated
  using (true);

create policy "Authenticated users can RSVP for themselves"
  on public.event_rsvps for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own RSVP or Hosts can manage event RSVPs"
  on public.event_rsvps for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (
      select 1 from public.community_events e
      where e.id = event_id and e.host_id = (select auth.uid())
    )
  )
  with check (
    (select auth.uid()) = user_id
    or exists (
      select 1 from public.community_events e
      where e.id = event_id and e.host_id = (select auth.uid())
    )
  );

create policy "Users can delete their own RSVP"
  on public.event_rsvps for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 4. Explicit Data API Role Grants
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.community_events, public.event_rsvps to anon, authenticated;
grant insert, update, delete on public.profiles, public.community_events, public.event_rsvps to authenticated;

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


-- ============================================================================
-- 5. Outdoor Social Logbook (SNS) — Profiles Extension, Logs, Likes, Comments,
--    Follows & Compressed WebP Photo Storage Bucket
-- ============================================================================

alter table public.profiles
  add column if not exists home_region text,
  add column if not exists pr_summary text,
  add column if not exists instagram_handle text,
  add column if not exists strava_url text;

create table if not exists public.outdoor_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  activity_date date not null,
  activity_type text not null check (activity_type in ('running', 'trail', 'hiking', 'trekking')),
  entry_kind text not null default 'daily' check (entry_kind in ('daily', 'race', 'mountain', 'session')),
  title text not null check (char_length(trim(title)) >= 1 and char_length(title) <= 120),
  memo text not null default '' check (char_length(memo) <= 2000),
  distance_km numeric(6, 2) check (distance_km is null or distance_km >= 0),
  elevation_gain_m integer check (elevation_gain_m is null or elevation_gain_m >= 0),
  duration_min integer check (duration_min is null or duration_min >= 0),
  pace_text text,
  finish_time_text text,
  photos text[] not null default '{}' check (cardinality(photos) <= 4),
  cover_theme text not null default 'alpine',
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  region text not null default '',
  city text not null default '',
  place_name text not null default '',
  lat double precision,
  lng double precision,
  linked_trail_id text,
  linked_race_id text,
  linked_race_series_id text,
  linked_race_name text,
  linked_race_category text check (linked_race_category is null or linked_race_category in ('road', 'trail')),
  linked_event_id uuid references public.community_events (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_outdoor_logs_user_date on public.outdoor_logs (user_id, activity_date desc, created_at desc);
create index if not exists idx_outdoor_logs_public_feed on public.outdoor_logs (activity_date desc, created_at desc) where visibility = 'public';
create index if not exists idx_outdoor_logs_linked_trail on public.outdoor_logs (linked_trail_id) where linked_trail_id is not null;
create index if not exists idx_outdoor_logs_linked_race_series on public.outdoor_logs (linked_race_series_id) where linked_race_series_id is not null;
create index if not exists idx_outdoor_logs_linked_event on public.outdoor_logs (linked_event_id) where linked_event_id is not null;

alter table public.outdoor_logs enable row level security;

create policy "Public logs or owner logs are readable"
  on public.outdoor_logs for select
  to anon, authenticated
  using (visibility = 'public' or (select auth.uid()) = user_id);

create policy "Authenticated users can insert their own outdoor logs"
  on public.outdoor_logs for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own outdoor logs"
  on public.outdoor_logs for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own outdoor logs"
  on public.outdoor_logs for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create table if not exists public.log_likes (
  log_id uuid not null references public.outdoor_logs (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (log_id, user_id)
);

create index if not exists idx_log_likes_user_id on public.log_likes (user_id);

alter table public.log_likes enable row level security;

create policy "Likes on visible logs are readable"
  on public.log_likes for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.outdoor_logs l
      where l.id = log_id and (l.visibility = 'public' or l.user_id = (select auth.uid()))
    )
  );

create policy "Authenticated users can like visible logs"
  on public.log_likes for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.outdoor_logs l
      where l.id = log_id and (l.visibility = 'public' or l.user_id = (select auth.uid()))
    )
  );

create policy "Users can remove their own likes"
  on public.log_likes for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create table if not exists public.log_comments (
  id uuid primary key default gen_random_uuid(),
  log_id uuid not null references public.outdoor_logs (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(trim(body)) >= 1 and char_length(body) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists idx_log_comments_log_created on public.log_comments (log_id, created_at asc);
create index if not exists idx_log_comments_user_id on public.log_comments (user_id);

alter table public.log_comments enable row level security;

create policy "Comments on visible logs are readable"
  on public.log_comments for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.outdoor_logs l
      where l.id = log_id and (l.visibility = 'public' or l.user_id = (select auth.uid()))
    )
  );

create policy "Authenticated users can comment on visible logs"
  on public.log_comments for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.outdoor_logs l
      where l.id = log_id and (l.visibility = 'public' or l.user_id = (select auth.uid()))
    )
  );

create policy "Users can delete their own comments or comments on their logs"
  on public.log_comments for delete
  to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (
      select 1 from public.outdoor_logs l
      where l.id = log_id and l.user_id = (select auth.uid())
    )
  );

create table if not exists public.user_follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create index if not exists idx_user_follows_following_id on public.user_follows (following_id);

alter table public.user_follows enable row level security;

create policy "Follow graph is publicly readable"
  on public.user_follows for select
  to anon, authenticated
  using (true);

create policy "Authenticated users can follow others"
  on public.user_follows for insert
  to authenticated
  with check ((select auth.uid()) = follower_id);

create policy "Users can unfollow"
  on public.user_follows for delete
  to authenticated
  using ((select auth.uid()) = follower_id);

grant select on public.outdoor_logs, public.log_likes, public.log_comments, public.user_follows to anon, authenticated;
grant insert, update, delete on public.outdoor_logs to authenticated;
grant insert, delete on public.log_likes, public.log_comments, public.user_follows to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'outdoor-photos',
  'outdoor-photos',
  true,
  2097152,
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Outdoor photos are publicly readable"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'outdoor-photos');

create policy "Authenticated users can upload to their own outdoor-photos folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'outdoor-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Authenticated users can update their own outdoor-photos"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'outdoor-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'outdoor-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Authenticated users can delete their own outdoor-photos"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'outdoor-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- CivicSnap initial schema
-- Apply this migration once in the Supabase SQL editor (or with the Supabase CLI):
--   supabase db push
--
-- Security model:
--   * Public feed is readable by anon + authenticated roles.
--   * Citizens write only their own reports, upvotes and spam flags.
--   * Status changes and after-photo evidence go through a SECURITY DEFINER RPC
--     that checks profiles.role in Postgres.
--   * Counters are maintained by triggers so clients can never set them.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Profiles (one row per auth user, created automatically)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  role text not null default 'citizen' check (role in ('citizen', 'reviewer', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Issues
-- ---------------------------------------------------------------------------
create table if not exists public.issues (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  category text not null check (category in ('Pothole', 'Garbage', 'Streetlight', 'Drainage', 'Other')),
  severity_score smallint not null check (severity_score between 1 and 10),
  summary text check (summary is null or char_length(summary) <= 600),
  complaint_draft text check (complaint_draft is null or char_length(complaint_draft) <= 4000),
  before_image_url text not null,
  after_image_url text,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  area_address text check (area_address is null or char_length(area_address) <= 240),
  status text not null default 'Open' check (status in ('Open', 'In Progress', 'Resolved')),
  upvote_count integer not null default 0 check (upvote_count >= 0),
  spam_count integer not null default 0 check (spam_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists issues_created_at_idx on public.issues (created_at desc);
create index if not exists issues_status_idx on public.issues (status);
create index if not exists issues_category_idx on public.issues (category);
create index if not exists issues_lat_lng_idx on public.issues (latitude, longitude);
create index if not exists issues_user_created_idx on public.issues (user_id, created_at desc);

create table if not exists public.issue_upvotes (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.issues (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (issue_id, user_id)
);

create index if not exists issue_upvotes_issue_idx on public.issue_upvotes (issue_id);
create index if not exists issue_upvotes_user_idx on public.issue_upvotes (user_id);

create table if not exists public.status_events (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.issues (id) on delete cascade,
  status text not null check (status in ('Open', 'In Progress', 'Resolved')),
  note text check (note is null or char_length(note) <= 500),
  actor_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists status_events_issue_idx on public.status_events (issue_id, created_at);

create table if not exists public.spam_reports (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.issues (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 500),
  created_at timestamptz not null default now(),
  unique (issue_id, user_id)
);

create index if not exists spam_reports_issue_idx on public.spam_reports (issue_id);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists issues_set_updated_at on public.issues;
create trigger issues_set_updated_at
before update on public.issues
for each row execute function public.set_updated_at();

-- The role check is centralised here so policies and RPCs avoid recursive
-- queries against public.profiles.
create or replace function public.current_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select role from public.profiles where id = auth.uid()), 'anon');
$$;

revoke all on function public.current_role() from public;
grant execute on function public.current_role() to authenticated;

-- Create a profile for every new auth user, including anonymous sign-ins.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, role)
  values (new.id, new.email, 'citizen')
  on conflict (id) do update set email = coalesce(excluded.email, public.profiles.email);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Counter triggers
-- ---------------------------------------------------------------------------
create or replace function public.sync_upvote_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.issues set upvote_count = upvote_count + 1 where id = new.issue_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.issues set upvote_count = greatest(upvote_count - 1, 0) where id = old.issue_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists issue_upvotes_sync_count on public.issue_upvotes;
create trigger issue_upvotes_sync_count
after insert or delete on public.issue_upvotes
for each row execute function public.sync_upvote_count();

create or replace function public.sync_spam_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.issues set spam_count = spam_count + 1 where id = new.issue_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.issues set spam_count = greatest(spam_count - 1, 0) where id = old.issue_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists spam_reports_sync_count on public.spam_reports;
create trigger spam_reports_sync_count
after insert or delete on public.spam_reports
for each row execute function public.sync_spam_count();

-- Daily report limit, serialised per user with an advisory lock so two rapid
-- submissions cannot both pass the count.
create or replace function public.enforce_daily_report_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recent_count integer;
begin
  if new.user_id is null then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));

  select count(*) into recent_count
  from public.issues
  where user_id = new.user_id
    and created_at > now() - interval '24 hours';

  if recent_count >= 10 then
    raise exception 'DAILY_LIMIT_REACHED' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

drop trigger if exists issues_daily_limit on public.issues;
create trigger issues_daily_limit
before insert on public.issues
for each row execute function public.enforce_daily_report_limit();

-- ---------------------------------------------------------------------------
-- Nearby duplicate lookup (Haversine with a cheap bounding-box prefilter)
-- ---------------------------------------------------------------------------
create or replace function public.get_nearby_issues(
  lat double precision,
  lng double precision,
  radius_meters double precision default 50,
  category_filter text default null
)
returns setof public.issues
language sql
stable
security invoker
set search_path = public
as $$
  with params as (
    select
      least(greatest(radius_meters, 1), 5000) as radius,
      case
        when abs(lat) > 89.9 then 180.0
        else least(1.0, greatest(0.0001, cos(radians(lat)))) * 111320.0
      end as lng_unit
  )
  select i.*
  from public.issues i, params p
  where i.status <> 'Resolved'
    and (category_filter is null or i.category = category_filter)
    and i.latitude between lat - (p.radius / 111320.0) and lat + (p.radius / 111320.0)
    and i.longitude between lng - (p.radius / p.lng_unit) and lng + (p.radius / p.lng_unit)
    and (
      6371000.0 * 2 * asin(
        least(
          1.0,
          sqrt(
            power(sin(radians(i.latitude - lat) / 2), 2) +
            cos(radians(lat)) * cos(radians(i.latitude)) *
            power(sin(radians(i.longitude - lng) / 2), 2)
          )
        )
      )
    ) <= p.radius
  order by (
    6371000.0 * 2 * asin(
      least(
        1.0,
        sqrt(
          power(sin(radians(i.latitude - lat) / 2), 2) +
          cos(radians(lat)) * cos(radians(i.latitude)) *
          power(sin(radians(i.longitude - lng) / 2), 2)
        )
      )
    )
  );
$$;

revoke all on function public.get_nearby_issues(double precision, double precision, double precision, text) from public;
grant execute on function public.get_nearby_issues(double precision, double precision, double precision, text) to anon, authenticated;

create or replace function public.get_civic_stats()
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  select jsonb_build_object(
    'total', count(*),
    'open', count(*) filter (where status = 'Open'),
    'in_progress', count(*) filter (where status = 'In Progress'),
    'resolved', count(*) filter (where status = 'Resolved'),
    'upvotes', coalesce(sum(upvote_count), 0)
  )
  from public.issues;
$$;

revoke all on function public.get_civic_stats() from public;
grant execute on function public.get_civic_stats() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Reviewer status update RPC
-- ---------------------------------------------------------------------------
create or replace function public.update_issue_status(
  p_issue_id uuid,
  p_status text,
  p_after_image_url text default null,
  p_note text default null
)
returns public.issues
language plpgsql
security definer
set search_path = public
as $$
declare
  v_issue public.issues;
  v_role text;
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'NOT_AUTHORIZED' using errcode = 'P0001';
  end if;

  select role into v_role from public.profiles where id = v_uid;
  if v_role is null or v_role not in ('reviewer', 'admin') then
    raise exception 'NOT_AUTHORIZED' using errcode = 'P0001';
  end if;

  if p_status is null or p_status not in ('Open', 'In Progress', 'Resolved') then
    raise exception 'INVALID_STATUS' using errcode = 'P0001';
  end if;

  if p_note is not null and char_length(p_note) > 500 then
    raise exception 'VALIDATION' using errcode = 'P0001';
  end if;

  select * into v_issue from public.issues where id = p_issue_id for update;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0001';
  end if;

  if p_status = 'Resolved'
     and nullif(trim(coalesce(p_after_image_url, '')), '') is null
     and v_issue.after_image_url is null then
    raise exception 'EVIDENCE_REQUIRED' using errcode = 'P0001';
  end if;

  update public.issues
  set
    status = p_status,
    after_image_url = coalesce(nullif(trim(p_after_image_url), ''), after_image_url),
    updated_at = now()
  where id = p_issue_id
  returning * into v_issue;

  insert into public.status_events (issue_id, status, note, actor_id)
  values (
    p_issue_id,
    p_status,
    nullif(trim(coalesce(p_note, '')), ''),
    v_uid
  );

  return v_issue;
end;
$$;

revoke all on function public.update_issue_status(uuid, text, text, text) from public;
grant execute on function public.update_issue_status(uuid, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.issues enable row level security;
alter table public.issue_upvotes enable row level security;
alter table public.status_events enable row level security;
alter table public.spam_reports enable row level security;

-- Profiles: a user reads/updates only their own row. Role changes are done by
-- a service-role admin, never from the browser.
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own
on public.profiles for select
to authenticated
using (id = auth.uid());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own
on public.profiles for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

-- Issues: everyone can read; only a signed-in user can insert their own row.
-- No client update/delete policies exist — reviewers use the RPC.
drop policy if exists issues_select_all on public.issues;
create policy issues_select_all
on public.issues for select
to anon, authenticated
using (true);

drop policy if exists issues_insert_own on public.issues;
create policy issues_insert_own
on public.issues for insert
to authenticated
with check (auth.uid() = user_id);

-- Upvotes: one row per user is enforced by the unique constraint.
drop policy if exists upvotes_select_own on public.issue_upvotes;
create policy upvotes_select_own
on public.issue_upvotes for select
to authenticated
using (user_id = auth.uid());

drop policy if exists upvotes_insert_own on public.issue_upvotes;
create policy upvotes_insert_own
on public.issue_upvotes for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists upvotes_delete_own on public.issue_upvotes;
create policy upvotes_delete_own
on public.issue_upvotes for delete
to authenticated
using (user_id = auth.uid());

-- Status events are public history; writes go through the RPC only.
drop policy if exists status_events_select_all on public.status_events;
create policy status_events_select_all
on public.status_events for select
to anon, authenticated
using (true);

-- Spam flags: the reporter and reviewers can read; only the reporter writes.
drop policy if exists spam_reports_select_own_or_reviewer on public.spam_reports;
create policy spam_reports_select_own_or_reviewer
on public.spam_reports for select
to authenticated
using (user_id = auth.uid() or public.current_role() in ('reviewer', 'admin'));

drop policy if exists spam_reports_insert_own on public.spam_reports;
create policy spam_reports_insert_own
on public.spam_reports for insert
to authenticated
with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Explicit grants (defence in depth on top of RLS)
-- ---------------------------------------------------------------------------
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (email) on public.profiles to authenticated;

revoke all on public.issues from anon, authenticated;
grant select on public.issues to anon, authenticated;
grant insert on public.issues to authenticated;

revoke all on public.issue_upvotes from anon, authenticated;
grant select, insert, delete on public.issue_upvotes to authenticated;

revoke all on public.status_events from anon, authenticated;
grant select on public.status_events to anon, authenticated;

revoke all on public.spam_reports from anon, authenticated;
grant select, insert on public.spam_reports to authenticated;

-- ---------------------------------------------------------------------------
-- Storage bucket for compressed photos
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'civic_images',
  'civic_images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists civic_images_public_read on storage.objects;
create policy civic_images_public_read
on storage.objects for select
to anon, authenticated
using (bucket_id = 'civic_images');

drop policy if exists civic_images_upload_own_folder on storage.objects;
create policy civic_images_upload_own_folder
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'civic_images'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists civic_images_update_own_folder on storage.objects;
create policy civic_images_update_own_folder
on storage.objects for update
to authenticated
using (
  bucket_id = 'civic_images'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'civic_images'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists civic_images_delete_own_folder on storage.objects;
create policy civic_images_delete_own_folder
on storage.objects for delete
to authenticated
using (
  bucket_id = 'civic_images'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- =====================================================================
-- EEE Laboratory Equipment Management App
-- Migration 1: types, tables, triggers, views
-- Run migrations in order: schema -> rls -> storage, then seed.sql.
-- =====================================================================

-- ---------- Types ----------
-- pending = signed up, waiting for an admin; disabled = rejected or deactivated.
create type public.app_role as enum ('pending', 'technician', 'lecturer', 'admin', 'disabled');
create type public.equipment_status as enum ('available', 'in_use', 'under_maintenance', 'out_of_service');
create type public.media_kind as enum ('photo', 'serial_photo', 'video');
create type public.inspection_result as enum ('pass', 'needs_attention', 'fail');

-- ---------- Settings (editable by admins) ----------
create table public.app_settings (
  key   text primary key,
  value text not null
);

insert into public.app_settings (key, value) values
  ('lecturers_can_edit', 'false'),
  ('inspection_interval_days', '31'),
  -- Comma separated email domains allowed to sign up, e.g. 'univ.jfn.ac.lk,eng.jfn.ac.lk'.
  -- Empty means "any domain" and is meant for local testing only.
  ('allowed_email_domains', '');

-- ---------- Profiles (one per signed-in user) ----------
create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  email          text not null,
  full_name      text,
  role           public.app_role not null default 'pending',
  requested_role public.app_role check (requested_role in ('technician', 'lecturer')),
  requested_note text,
  created_at     timestamptz not null default now(),
  approved_at    timestamptz,
  approved_by    uuid references public.profiles (id) on delete set null
);

-- ---------- Labs and categories ----------
create table public.labs (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[A-Z0-9]{2,6}$'),
  name        text not null unique,
  description text,
  sort_order  int not null default 0
);

create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique check (code ~ '^[A-Z0-9]{2,6}$'),
  name       text not null unique,
  sort_order int not null default 0
);

-- Which technician / instructor may edit which lab.
create table public.lab_assignments (
  user_id uuid not null references public.profiles (id) on delete cascade,
  lab_id  uuid not null references public.labs (id) on delete cascade,
  primary key (user_id, lab_id)
);

-- ---------- Equipment ----------
create table public.equipment (
  id              uuid primary key default gen_random_uuid(),
  asset_id        text not null,
  name            text not null check (length(trim(name)) between 2 and 120),
  category_id     uuid not null references public.categories (id),
  custom_category text check (length(custom_category) <= 80),
  serial_number   text check (length(serial_number) <= 80),
  manufacturer    text check (length(manufacturer) <= 80),
  model           text check (length(model) <= 80),
  status          public.equipment_status not null default 'available',
  lab_id          uuid not null references public.labs (id),
  location_detail text check (length(location_detail) <= 120),
  usage_video_url text check (usage_video_url is null or usage_video_url ~* '^https?://'),
  public_note     text check (length(public_note) <= 500),
  staff_note      text check (length(staff_note) <= 1000),
  created_by      uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint equipment_asset_id_unique unique (asset_id),
  constraint equipment_asset_id_format check (asset_id ~ '^[A-Z0-9][A-Z0-9-]{2,39}$')
);

-- A serial number may appear only once per equipment type.
create unique index equipment_serial_per_category
  on public.equipment (category_id, lower(serial_number))
  where serial_number is not null and serial_number <> '';

create index equipment_lab_idx on public.equipment (lab_id);
create index equipment_status_idx on public.equipment (status);

create table public.equipment_media (
  id           uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipment (id) on delete cascade,
  kind         public.media_kind not null default 'photo',
  storage_path text not null unique,
  caption      text check (length(caption) <= 120),
  created_by   uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now()
);
create index equipment_media_equipment_idx on public.equipment_media (equipment_id);

-- One row per test. Never overwritten, so the monthly history is kept.
create table public.inspections (
  id           uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipment (id) on delete cascade,
  inspected_on date not null default current_date,
  inspected_by uuid not null references public.profiles (id),
  result       public.inspection_result not null,
  status_after public.equipment_status,
  notes        text check (length(notes) <= 1000),
  evidence_path text,
  created_at   timestamptz not null default now(),
  constraint inspections_not_future check (inspected_on <= current_date + 1)
);
create index inspections_equipment_idx on public.inspections (equipment_id, inspected_on desc);

create table public.audit_log (
  id         bigint generated always as identity primary key,
  table_name text not null,
  record_id  uuid,
  action     text not null,
  changed_by uuid,
  changed_at timestamptz not null default now(),
  old_data   jsonb,
  new_data   jsonb
);
create index audit_log_record_idx on public.audit_log (record_id, changed_at desc);
create index audit_log_time_idx on public.audit_log (changed_at desc);

-- Reports from students about a missing, damaged or unreadable label / item.
create table public.problem_reports (
  id           uuid primary key default gen_random_uuid(),
  equipment_id uuid references public.equipment (id) on delete set null,
  asset_hint   text check (length(asset_hint) <= 60),
  message      text not null check (length(message) between 5 and 1000),
  contact      text check (length(contact) <= 200),
  status       text not null default 'open' check (status in ('open', 'resolved')),
  created_at   timestamptz not null default now()
);

-- ---------- Generic triggers ----------
create function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger equipment_set_updated_at
  before update on public.equipment
  for each row execute function public.set_updated_at();

-- Writes a row to audit_log for every insert / update / delete.
create function public.log_audit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  rec jsonb;
begin
  if tg_op = 'DELETE' then rec := to_jsonb(old); else rec := to_jsonb(new); end if;
  insert into public.audit_log (table_name, record_id, action, changed_by, old_data, new_data)
  values (
    tg_table_name,
    nullif(rec ->> 'id', '')::uuid,
    tg_op,
    auth.uid(),
    case when tg_op = 'INSERT' then null else to_jsonb(old) end,
    case when tg_op = 'DELETE' then null else to_jsonb(new) end
  );
  return null;
end $$;

create trigger equipment_audit after insert or update or delete on public.equipment
  for each row execute function public.log_audit();
create trigger inspections_audit after insert or update or delete on public.inspections
  for each row execute function public.log_audit();
create trigger equipment_media_audit after insert or update or delete on public.equipment_media
  for each row execute function public.log_audit();
create trigger lab_assignments_audit after insert or update or delete on public.lab_assignments
  for each row execute function public.log_audit();
create trigger profiles_audit after update or delete on public.profiles
  for each row execute function public.log_audit();

-- Recording an inspection with a "status after" also updates the equipment.
create function public.apply_inspection_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status_after is not null then
    update public.equipment
       set status = new.status_after
     where id = new.equipment_id and status is distinct from new.status_after;
  end if;
  return new;
end $$;

create trigger inspections_apply_status after insert on public.inspections
  for each row execute function public.apply_inspection_status();

-- ---------- Email domain restriction ----------
create function public.is_email_allowed(p_email text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  domains text;
  dom text;
begin
  select value into domains from public.app_settings where key = 'allowed_email_domains';
  if domains is null or btrim(domains) = '' then
    return true; -- not configured: local testing only
  end if;
  dom := lower(split_part(coalesce(p_email, ''), '@', 2));
  return dom <> '' and dom = any (
    select btrim(lower(d)) from unnest(string_to_array(domains, ',')) as d
  );
end $$;

-- Reject sign-ups from other domains even if someone bypasses the app.
create function public.enforce_email_domain() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_email_allowed(new.email) then
    raise exception 'Sign-up is limited to university email addresses';
  end if;
  return new;
end $$;

create trigger on_auth_user_before_insert
  before insert on auth.users
  for each row execute function public.enforce_email_domain();

-- Every new auth user gets a profile with no role until an admin approves it.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, lower(new.email), nullif(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Views ----------
-- Staff view: full record plus last inspection, media counts and "due" flag.
-- security_invoker means row level security of the caller still applies.
create view public.equipment_overview with (security_invoker = true) as
select
  e.*,
  c.name as category_name,
  c.code as category_code,
  l.name as lab_name,
  l.code as lab_code,
  li.inspected_on as last_inspection,
  li.result as last_result,
  (select count(*) from public.equipment_media m where m.equipment_id = e.id)::int as media_count,
  exists (
    select 1 from public.equipment_media m
    where m.equipment_id = e.id and m.kind = 'serial_photo'
  ) as has_serial_photo,
  (
    li.inspected_on is null
    or li.inspected_on < current_date - coalesce(
         (select nullif(s.value, '')::int from public.app_settings s where s.key = 'inspection_interval_days'),
         31)
  ) as inspection_due
from public.equipment e
join public.categories c on c.id = e.category_id
join public.labs l on l.id = e.lab_id
left join lateral (
  select i.inspected_on, i.result
  from public.inspections i
  where i.equipment_id = e.id
  order by i.inspected_on desc, i.created_at desc
  limit 1
) li on true;

-- Public view: ONLY the fields students may see. Runs with the owner's rights on
-- purpose, so anonymous visitors can read these columns but nothing else.
create view public.public_equipment with (security_invoker = false) as
select
  e.id,
  e.asset_id,
  e.name,
  c.name as category_name,
  e.custom_category,
  e.serial_number,
  e.manufacturer,
  e.model,
  e.status,
  l.name as lab_name,
  e.location_detail,
  e.usage_video_url,
  e.public_note,
  (select max(i.inspected_on) from public.inspections i where i.equipment_id = e.id) as last_inspection,
  e.updated_at
from public.equipment e
join public.categories c on c.id = e.category_id
join public.labs l on l.id = e.lab_id;

create view public.public_equipment_media with (security_invoker = false) as
select m.id, m.equipment_id, m.kind, m.storage_path, m.caption, m.created_at
from public.equipment_media m;

-- Names of approved staff, for "inspected by" and history. No emails exposed.
create view public.staff_names with (security_invoker = false) as
select p.id, coalesce(nullif(p.full_name, ''), p.email) as name
from public.profiles p
where p.role in ('technician', 'lecturer', 'admin')
  and exists (select 1 from public.profiles me
              where me.id = auth.uid() and me.role in ('technician', 'lecturer', 'admin'));

-- A new user fills in their name and the role they are asking for.
create function public.set_my_profile(p_full_name text, p_requested_role public.app_role, p_note text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if p_requested_role not in ('technician', 'lecturer') then
    raise exception 'Requested role must be technician or lecturer';
  end if;
  if length(btrim(coalesce(p_full_name, ''))) < 2 then
    raise exception 'Please enter your full name';
  end if;
  update public.profiles
     set full_name = left(btrim(p_full_name), 120),
         requested_role = p_requested_role,
         requested_note = nullif(left(btrim(coalesce(p_note, '')), 300), '')
   where id = auth.uid();
end $$;

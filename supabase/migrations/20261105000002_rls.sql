-- =====================================================================
-- Migration 2: access helpers, Row Level Security, grants
--
-- Rules (from the permission matrix):
--   public / anonymous : read ONLY the public views; may file a problem report
--   technician         : read everything; add/edit equipment, media and
--                        inspections for ASSIGNED labs only
--   lecturer           : read everything; edits only if the department
--                        enabled "lecturers_can_edit"
--   admin              : everything, including accounts, labs and settings
--   pending            : same as public until an admin approves the account
-- =====================================================================

-- ---------- Helper functions ----------
create function public.current_app_role() returns public.app_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.current_app_role() in ('technician', 'lecturer', 'admin'), false)
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.current_app_role() = 'admin', false)
$$;

create function public.lecturers_can_edit() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select lower(value) = 'true' from public.app_settings where key = 'lecturers_can_edit'),
    false)
$$;

create function public.can_edit_lab(p_lab uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case public.current_app_role()
    when 'admin' then true
    when 'technician' then exists (
      select 1 from public.lab_assignments a
      where a.user_id = auth.uid() and a.lab_id = p_lab)
    when 'lecturer' then public.lecturers_can_edit()
    else false
  end
$$;

create function public.can_edit_equipment(p_equipment uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select public.can_edit_lab(e.lab_id) from public.equipment e where e.id = p_equipment),
    false)
$$;

-- Storage paths look like "<equipment-uuid>/<file>". Safe against malformed paths.
create function public.can_edit_equipment_path(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.can_edit_equipment(split_part(p_name, '/', 1)::uuid)
    else false
  end
$$;

-- Suggests the next free asset ID, e.g. EEE-ELX-DSO-003.
create function public.next_asset_id(p_lab uuid, p_category uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  prefix text;
  n int;
begin
  if not public.is_staff() then
    raise exception 'Staff only';
  end if;
  select 'EEE-' || l.code || '-' || c.code || '-' into prefix
    from public.labs l, public.categories c
   where l.id = p_lab and c.id = p_category;
  if prefix is null then
    return null;
  end if;
  select coalesce(max((substring(e.asset_id from '([0-9]+)$'))::int), 0) + 1 into n
    from public.equipment e
   where e.asset_id ~ ('^' || prefix || '[0-9]+$');
  return prefix || lpad(n::text, 3, '0');
end $$;

-- Change history of one equipment item: its own edits, its inspections and its
-- media. SECURITY INVOKER, so the audit_log rules above still decide who can read.
create function public.equipment_history(p_equipment uuid)
returns table (
  id bigint,
  table_name text,
  action text,
  changed_by uuid,
  changed_at timestamptz,
  old_data jsonb,
  new_data jsonb
)
language sql stable security invoker set search_path = public as $$
  select a.id, a.table_name, a.action, a.changed_by, a.changed_at, a.old_data, a.new_data
  from public.audit_log a
  where a.table_name in ('equipment', 'inspections', 'equipment_media')
    and (
      a.record_id = p_equipment
      or a.new_data ->> 'equipment_id' = p_equipment::text
      or a.old_data ->> 'equipment_id' = p_equipment::text
    )
  order by a.changed_at desc, a.id desc
  limit 200
$$;

-- ---------- Turn RLS on everywhere ----------
alter table public.app_settings     enable row level security;
alter table public.profiles         enable row level security;
alter table public.labs             enable row level security;
alter table public.categories       enable row level security;
alter table public.lab_assignments  enable row level security;
alter table public.equipment        enable row level security;
alter table public.equipment_media  enable row level security;
alter table public.inspections      enable row level security;
alter table public.audit_log        enable row level security;
alter table public.problem_reports  enable row level security;

-- ---------- app_settings ----------
create policy settings_read on public.app_settings
  for select to authenticated using (true);
create policy settings_admin_update on public.app_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- profiles ----------
-- Users can read their own profile; admins read and manage all.
-- Normal users change their profile ONLY through set_my_profile().
create policy profiles_read on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
create policy profiles_admin_update on public.profiles
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy profiles_admin_delete on public.profiles
  for delete to authenticated using (public.is_admin() and id <> auth.uid());

-- ---------- labs and categories ----------
-- Readable by everyone (the public catalogue needs them for filters).
create policy labs_read on public.labs
  for select to anon, authenticated using (true);
create policy labs_admin_write on public.labs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy categories_read on public.categories
  for select to anon, authenticated using (true);
create policy categories_admin_write on public.categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- lab_assignments ----------
create policy assignments_read on public.lab_assignments
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy assignments_admin_write on public.lab_assignments
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- equipment ----------
create policy equipment_staff_read on public.equipment
  for select to authenticated using (public.is_staff());
create policy equipment_insert on public.equipment
  for insert to authenticated with check (public.can_edit_lab(lab_id));
create policy equipment_update on public.equipment
  for update to authenticated
  using (public.can_edit_lab(lab_id))
  with check (public.can_edit_lab(lab_id));
create policy equipment_admin_delete on public.equipment
  for delete to authenticated using (public.is_admin());

-- ---------- equipment_media ----------
create policy media_staff_read on public.equipment_media
  for select to authenticated using (public.is_staff());
create policy media_insert on public.equipment_media
  for insert to authenticated with check (public.can_edit_equipment(equipment_id));
create policy media_delete on public.equipment_media
  for delete to authenticated using (public.can_edit_equipment(equipment_id));

-- ---------- inspections ----------
-- Append-only: allowed to add, never to edit or delete (except admins deleting).
create policy inspections_staff_read on public.inspections
  for select to authenticated using (public.is_staff());
create policy inspections_insert on public.inspections
  for insert to authenticated
  with check (inspected_by = auth.uid() and public.can_edit_equipment(equipment_id));
create policy inspections_admin_delete on public.inspections
  for delete to authenticated using (public.is_admin());

-- ---------- audit_log ----------
create policy audit_read on public.audit_log
  for select to authenticated
  using (
    public.is_admin()
    or (public.is_staff() and table_name in ('equipment', 'inspections', 'equipment_media'))
  );

-- ---------- problem_reports ----------
create policy reports_insert on public.problem_reports
  for insert to anon, authenticated with check (status = 'open');
create policy reports_staff_read on public.problem_reports
  for select to authenticated using (public.is_staff());
create policy reports_staff_update on public.problem_reports
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---------- Grants ----------
-- Start from nothing for anonymous visitors, then add only what they need.
revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from authenticated;

grant usage on schema public to anon, authenticated;

grant select on public.labs, public.categories to anon, authenticated;
grant select on public.public_equipment, public.public_equipment_media to anon, authenticated;
grant insert on public.problem_reports to anon, authenticated;

grant select, insert, update, delete on
  public.profiles, public.lab_assignments, public.equipment, public.equipment_media,
  public.inspections, public.problem_reports, public.labs, public.categories
  to authenticated;
grant select on public.audit_log, public.equipment_overview, public.staff_names to authenticated;
grant select, update on public.app_settings to authenticated;

grant execute on function public.is_email_allowed(text) to anon, authenticated;
grant execute on function public.set_my_profile(text, public.app_role, text) to authenticated;
grant execute on function public.next_asset_id(uuid, uuid) to authenticated;
grant execute on function public.equipment_history(uuid) to authenticated;

-- =====================================================================
-- Access-rule tests. Run by scripts/test-db.sh after the migrations.
-- Each check prints "ok - ..." and the whole run stops at the first failure.
-- Roles are switched the way Supabase does it: a role plus a JWT user id.
-- =====================================================================

create schema t;
grant usage on schema t to anon, authenticated;

-- Passes when the statement raises an error (permission denied, RLS, constraint...).
create function t.blocked(p_sql text, p_label text) returns void
language plpgsql as $$
declare failed boolean := false;
begin
  begin
    execute p_sql;
  exception when others then
    failed := true;
  end;
  if not failed then
    raise exception 'FAIL - %: statement was allowed but should be blocked', p_label;
  end if;
  raise notice 'ok - %', p_label;
end $$;

-- Passes when the statement succeeds.
create function t.allowed(p_sql text, p_label text) returns void
language plpgsql as $$
begin
  execute p_sql;
  raise notice 'ok - %', p_label;
exception when others then
  raise exception 'FAIL - %: statement was blocked (%)', p_label, sqlerrm;
end $$;

-- Passes when an UPDATE/DELETE touches exactly p_rows rows (RLS filters silently).
create function t.affects(p_sql text, p_rows int, p_label text) returns void
language plpgsql as $$
declare n bigint;
begin
  execute p_sql;
  get diagnostics n = row_count;
  if n <> p_rows then
    raise exception 'FAIL - %: changed % rows, expected %', p_label, n, p_rows;
  end if;
  raise notice 'ok - %', p_label;
end $$;

-- Passes when a SELECT returns exactly p_rows rows.
create function t.rows_are(p_sql text, p_rows int, p_label text) returns void
language plpgsql as $$
declare n int;
begin
  execute 'select count(*) from (' || p_sql || ') q' into n;
  if n <> p_rows then
    raise exception 'FAIL - %: got % rows, expected %', p_label, n, p_rows;
  end if;
  raise notice 'ok - %', p_label;
end $$;

-- Looks up ids with the rights of the test owner, so any role can use them.
create function t.eq(p_asset text) returns uuid
language sql security definer as $$ select id from public.equipment where asset_id = p_asset $$;
create function t.lab(p_code text) returns uuid
language sql security definer as $$ select id from public.labs where code = p_code $$;
create function t.cat(p_code text) returns uuid
language sql security definer as $$ select id from public.categories where code = p_code $$;
grant execute on all functions in schema t to anon, authenticated;

-- ---------- Users ----------
-- admin ...01, tech1 (Electronics) ...02, tech2 (Control) ...03, lecturer ...04, pending ...05
update public.app_settings set value = 'uni.test' where key = 'allowed_email_domains';

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'Admin@uni.test'),
  ('a0000000-0000-0000-0000-000000000002', 'tech1@uni.test'),
  ('a0000000-0000-0000-0000-000000000003', 'tech2@uni.test'),
  ('a0000000-0000-0000-0000-000000000004', 'lecturer@uni.test'),
  ('a0000000-0000-0000-0000-000000000005', 'newbie@uni.test');

do $$ begin
  if (select count(*) from public.profiles) <> 5 then raise exception 'FAIL - profile rows were not created for new users'; end if;
  if exists (select 1 from public.profiles where role <> 'pending') then raise exception 'FAIL - new users must start as pending'; end if;
  if not exists (select 1 from public.profiles where email = 'admin@uni.test') then raise exception 'FAIL - email should be stored lower case'; end if;
  raise notice 'ok - new users get a pending profile (email lower-cased)';
end $$;

update public.profiles set role = 'admin',      full_name = 'Admin User'   where id = 'a0000000-0000-0000-0000-000000000001';
update public.profiles set role = 'technician', full_name = 'Tech One'     where id = 'a0000000-0000-0000-0000-000000000002';
update public.profiles set role = 'technician', full_name = 'Tech Two'     where id = 'a0000000-0000-0000-0000-000000000003';
update public.profiles set role = 'lecturer',   full_name = 'Lecturer One' where id = 'a0000000-0000-0000-0000-000000000004';
insert into public.lab_assignments (user_id, lab_id) values
  ('a0000000-0000-0000-0000-000000000002', t.lab('ELX')),
  ('a0000000-0000-0000-0000-000000000003', t.lab('CTL'));

-- ---------- Email domain restriction (database backstop) ----------
select t.blocked($q$insert into auth.users (email) values ('someone@gmail.com')$q$, 'sign-up from another domain is rejected');
select t.allowed($q$insert into auth.users (email) values ('ok@uni.test')$q$, 'sign-up from the university domain is accepted');
select t.blocked($q$insert into auth.users (email) values ('x@uni.test.evil.com')$q$, 'look-alike domain is rejected');
do $$ begin
  if not public.is_email_allowed('a@UNI.test') then raise exception 'FAIL - domain check should ignore case'; end if;
  raise notice 'ok - domain check ignores case';
end $$;

-- ---------- Table constraints ----------
select t.blocked(
  format($q$insert into public.equipment (asset_id, name, category_id, lab_id) values ('eee-bad', 'X Y', %L, %L)$q$, t.cat('DSO'), t.lab('ELX')),
  'asset id must be upper case and well formed');
select t.blocked(
  format($q$insert into public.equipment (asset_id, name, category_id, lab_id) values ('EEE-ELX-DSO-001', 'Dup', %L, %L)$q$, t.cat('DSO'), t.lab('ELX')),
  'asset id must be unique');
select t.blocked(
  format($q$insert into public.equipment (asset_id, name, category_id, lab_id, serial_number) values ('EEE-ELX-DSO-090', 'Dup serial', %L, %L, 'demo-0001')$q$, t.cat('DSO'), t.lab('ELX')),
  'serial number must be unique per category (case-insensitive)');
select t.allowed(
  format($q$insert into public.equipment (asset_id, name, category_id, lab_id, serial_number) values ('EEE-ELX-PSU-090', 'Same serial, other category', %L, %L, 'DEMO-0001')$q$, t.cat('PSU'), t.lab('ELX')),
  'same serial number is fine in a different category');
select t.blocked(
  format($q$insert into public.equipment (asset_id, name, category_id, lab_id, usage_video_url) values ('EEE-ELX-DSO-091', 'Bad link', %L, %L, 'javascript:alert(1)')$q$, t.cat('DSO'), t.lab('ELX')),
  'usage link must be http or https');
delete from public.equipment where asset_id = 'EEE-ELX-PSU-090';

-- =====================================================================
-- Anonymous visitor (students, no login)
-- =====================================================================
set role anon;
select t.rows_are('select 1 from public.public_equipment', 5, 'anon sees the published equipment');
select t.rows_are('select 1 from public.labs', 6, 'anon can read lab names for filters');
select t.blocked('select * from public.equipment', 'anon cannot read the equipment table');
select t.blocked('select * from public.equipment_overview', 'anon cannot read the staff overview');
select t.blocked('select * from public.profiles', 'anon cannot read profiles');
select t.blocked('select * from public.inspections', 'anon cannot read inspections');
select t.blocked('select * from public.audit_log', 'anon cannot read the audit log');
select t.blocked('select * from public.staff_names', 'anon cannot read staff names');
select t.blocked('select * from public.app_settings', 'anon cannot read settings');
select t.blocked($q$update public.equipment set status = 'available'$q$, 'anon cannot update equipment');
select t.blocked($q$delete from public.equipment$q$, 'anon cannot delete equipment');
select t.blocked($q$insert into public.labs (code, name) values ('ZZZ', 'Fake lab')$q$, 'anon cannot add labs');
select t.allowed($q$insert into public.problem_reports (asset_hint, message) values ('EEE-ELX-DSO-001', 'QR label is torn')$q$, 'anon can report a problem');
select t.blocked($q$insert into public.problem_reports (message, status) values ('trying to pre-resolve', 'resolved')$q$, 'anon cannot create a resolved report');
select t.blocked('select * from public.problem_reports', 'anon cannot read problem reports');
select t.blocked($q$select public.next_asset_id(public.labs.id, public.categories.id) from public.labs, public.categories limit 1$q$, 'anon cannot ask for asset id suggestions');
select t.rows_are('select 1 from public.public_equipment_media', 0, 'public media view works (empty for now)');
reset role;

do $$ begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'public_equipment'
               and column_name in ('staff_note', 'created_by', 'lab_id', 'category_id')) then
    raise exception 'FAIL - public_equipment exposes a staff-only or internal column';
  end if;
  raise notice 'ok - public view contains no staff-only columns';
end $$;

-- =====================================================================
-- Pending user (signed in, not approved yet)
-- =====================================================================
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000005', false);
set role authenticated;
select t.rows_are('select 1 from public.equipment', 0, 'pending user sees no equipment rows');
select t.rows_are('select 1 from public.profiles', 1, 'pending user sees only their own profile');
select t.affects($q$update public.profiles set role = 'admin' where id = 'a0000000-0000-0000-0000-000000000005'$q$, 0, 'pending user cannot promote themselves');
select t.blocked($q$insert into public.lab_assignments (user_id, lab_id) values ('a0000000-0000-0000-0000-000000000005', public.labs.id)$q$, 'pending user cannot assign themselves a lab');
select t.blocked(format($q$insert into public.equipment (asset_id, name, category_id, lab_id) values ('EEE-ELX-DSO-095', 'Sneaky', %L, %L)$q$, t.cat('DSO'), t.lab('ELX')), 'pending user cannot add equipment');
select t.blocked($q$select public.set_my_profile('New User', 'admin', null)$q$, 'cannot request the admin role');
select t.blocked($q$select public.set_my_profile('X', 'technician', null)$q$, 'name must be at least 2 characters');
select t.allowed($q$select public.set_my_profile('New User', 'technician', 'Electronics Lab TO')$q$, 'user can request technician access');
select t.rows_are($q$select 1 from public.profiles where role = 'pending' and requested_role = 'technician' and full_name = 'New User'$q$, 1, 'request is stored but role is still pending');
select t.rows_are('select 1 from public.public_equipment', 5, 'pending user sees the public catalogue');
select t.rows_are('select 1 from public.audit_log', 0, 'pending user cannot read the audit log');
select t.rows_are(format('select 1 from public.equipment_history(%L)', t.eq('EEE-ELX-DSO-001')), 0, 'pending user gets no change history');
reset role;

-- Rejected / deactivated accounts lose all staff access.
update public.profiles set role = 'disabled' where id = 'a0000000-0000-0000-0000-000000000005';
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000005', false);
set role authenticated;
select t.rows_are('select 1 from public.equipment', 0, 'disabled user sees no equipment rows');
select t.rows_are('select 1 from public.staff_names', 0, 'disabled user cannot read staff names');
select t.blocked($q$select public.next_asset_id(public.labs.id, public.categories.id) from public.labs, public.categories limit 1$q$, 'disabled user cannot use staff functions');
reset role;
update public.profiles set role = 'pending' where id = 'a0000000-0000-0000-0000-000000000005';

-- =====================================================================
-- Technician with Electronics Lab only
-- =====================================================================
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000002', false);
set role authenticated;
select t.rows_are('select 1 from public.equipment', 5, 'technician reads equipment of all labs');
select t.rows_are('select 1 from public.equipment_overview where inspection_due', 5, 'nothing inspected yet, so everything is due');
select t.rows_are('select 1 from public.staff_names', 4, 'technician can see staff names for "inspected by"');
select t.rows_are('select 1 from public.profiles', 1, 'technician cannot read other profiles');
select t.allowed(format($q$select public.next_asset_id(%L, %L)$q$, t.lab('ELX'), t.cat('DSO')), 'technician can ask for the next asset id');

do $$ declare nxt text; begin
  nxt := public.next_asset_id(t.lab('ELX'), t.cat('DSO'));
  if nxt <> 'EEE-ELX-DSO-002' then raise exception 'FAIL - next asset id was %, expected EEE-ELX-DSO-002', nxt; end if;
  raise notice 'ok - next asset id continues the numbering (%)', nxt;
end $$;

select t.allowed(format($q$insert into public.equipment (asset_id, name, category_id, lab_id, serial_number) values ('EEE-ELX-DSO-002', 'Second scope', %L, %L, 'T1-0001')$q$, t.cat('DSO'), t.lab('ELX')), 'technician adds equipment to their own lab');
select t.blocked(format($q$insert into public.equipment (asset_id, name, category_id, lab_id) values ('EEE-CTL-DSO-001', 'Wrong lab', %L, %L)$q$, t.cat('DSO'), t.lab('CTL')), 'technician cannot add equipment to another lab');
select t.affects($q$update public.equipment set location_detail = 'Bench 9' where asset_id = 'EEE-ELX-DSO-001'$q$, 1, 'technician edits equipment in their lab');
select t.affects($q$update public.equipment set location_detail = 'Bench 9' where asset_id = 'EEE-CTL-MMB-001'$q$, 0, 'technician cannot edit equipment in another lab');
select t.blocked($q$update public.equipment set lab_id = public.labs.id from public.labs where public.labs.code = 'CTL' and asset_id = 'EEE-ELX-DSO-001'$q$, 'technician cannot move equipment into a lab they do not manage');
select t.affects($q$delete from public.equipment where asset_id = 'EEE-ELX-DSO-001'$q$, 0, 'technician cannot delete equipment');

-- Inspections
select t.allowed(format($q$insert into public.inspections (equipment_id, inspected_by, result, status_after, notes) values (%L, 'a0000000-0000-0000-0000-000000000002', 'needs_attention', 'under_maintenance', 'Probe jack loose')$q$, t.eq('EEE-ELX-DSO-001')), 'technician records an inspection in their lab');
select t.rows_are($q$select 1 from public.public_equipment where asset_id = 'EEE-ELX-DSO-001' and status = 'under_maintenance' and last_inspection = current_date$q$, 1, 'inspection updated the status and last-inspection date');
select t.rows_are($q$select 1 from public.equipment_overview where asset_id = 'EEE-ELX-DSO-001' and not inspection_due and last_result = 'needs_attention'$q$, 1, 'overview shows the new inspection and clears the due flag');
select t.blocked(format($q$insert into public.inspections (equipment_id, inspected_by, result) values (%L, 'a0000000-0000-0000-0000-000000000002', 'pass')$q$, t.eq('EEE-CTL-MMB-001')), 'technician cannot inspect equipment in another lab');
select t.blocked(format($q$insert into public.inspections (equipment_id, inspected_by, result) values (%L, 'a0000000-0000-0000-0000-000000000003', 'pass')$q$, t.eq('EEE-ELX-DSO-001')), 'cannot record an inspection in someone else''s name');
select t.blocked(format($q$insert into public.inspections (equipment_id, inspected_by, result, inspected_on) values (%L, 'a0000000-0000-0000-0000-000000000002', 'pass', current_date + 30)$q$, t.eq('EEE-ELX-DSO-001')), 'inspection date cannot be in the future');
select t.affects($q$update public.inspections set result = 'pass'$q$, 0, 'inspections cannot be edited (history is kept)');
select t.affects($q$delete from public.inspections$q$, 0, 'inspections cannot be deleted by a technician');

-- Media rows
select t.allowed(format($q$insert into public.equipment_media (equipment_id, kind, storage_path) values (%L, 'serial_photo', %L || '/serial.jpg')$q$, t.eq('EEE-ELX-DSO-001'), t.eq('EEE-ELX-DSO-001')), 'technician attaches media to equipment in their lab');
select t.blocked(format($q$insert into public.equipment_media (equipment_id, kind, storage_path) values (%L, 'photo', %L || '/x.jpg')$q$, t.eq('EEE-CTL-MMB-001'), t.eq('EEE-CTL-MMB-001')), 'technician cannot attach media to another lab');

-- Privilege escalation attempts
select t.blocked($q$insert into public.lab_assignments (user_id, lab_id) values ('a0000000-0000-0000-0000-000000000002', public.labs.id)$q$, 'technician cannot assign more labs to themselves');
select t.affects($q$update public.app_settings set value = 'true' where key = 'lecturers_can_edit'$q$, 0, 'technician cannot change settings');
select t.blocked($q$insert into public.labs (code, name) values ('ZZZ', 'Fake lab')$q$, 'technician cannot add labs');
select t.affects($q$update public.profiles set role = 'admin' where id = 'a0000000-0000-0000-0000-000000000002'$q$, 0, 'technician cannot promote themselves');
select t.blocked($q$insert into public.audit_log (table_name, action) values ('equipment', 'FORGED')$q$, 'audit log cannot be written directly');
select t.blocked($q$delete from public.audit_log$q$, 'audit log cannot be deleted from');
select t.blocked($q$update public.audit_log set action = 'EDITED'$q$, 'audit log cannot be edited');

-- Audit log
select t.rows_are($q$select 1 from public.audit_log where table_name = 'equipment' and action = 'INSERT' and changed_by = 'a0000000-0000-0000-0000-000000000002'$q$, 1, 'audit log records who added equipment');
select t.rows_are($q$select 1 from public.audit_log where table_name = 'profiles'$q$, 0, 'technician cannot read profile changes in the audit log');
select t.rows_are($q$select 1 from public.audit_log where table_name = 'inspections'$q$, 1, 'technician can read inspection history');
-- History of the inspected item: its inspection insert, the status change it caused, and so on.
select t.rows_are(format($q$select 1 from public.equipment_history(%L) where table_name = 'inspections' and action = 'INSERT'$q$, t.eq('EEE-ELX-DSO-001')), 1, 'history lists the inspection');
select t.rows_are(format($q$select 1 from public.equipment_history(%L) where table_name = 'equipment' and action = 'UPDATE' and new_data ->> 'status' = 'under_maintenance'$q$, t.eq('EEE-ELX-DSO-001')), 1, 'history lists the status change caused by the inspection');
select t.rows_are(format($q$select 1 from public.equipment_history(%L) where table_name = 'equipment_media' and action = 'INSERT'$q$, t.eq('EEE-ELX-DSO-001')), 1, 'history lists the media that was attached');
select t.rows_are(format($q$select 1 from public.equipment_history(%L) where table_name = 'equipment' and new_data ->> 'location_detail' = 'Bench 9' and old_data ->> 'location_detail' is distinct from 'Bench 9'$q$, t.eq('EEE-ELX-DSO-001')), 1, 'history shows what the edit changed (old and new values)');

-- Storage
select t.allowed(format($q$insert into storage.objects (bucket_id, name) values ('equipment-media', %L || '/a.jpg')$q$, t.eq('EEE-ELX-DSO-001')), 'technician uploads a file for their lab');
select t.blocked(format($q$insert into storage.objects (bucket_id, name) values ('equipment-media', %L || '/a.jpg')$q$, t.eq('EEE-CTL-MMB-001')), 'technician cannot upload for another lab');
select t.blocked($q$insert into storage.objects (bucket_id, name) values ('equipment-media', 'not-a-uuid/a.jpg')$q$, 'malformed storage path is rejected');
select t.blocked($q$insert into storage.objects (bucket_id, name) values ('equipment-media', 'a.jpg')$q$, 'file without an equipment folder is rejected');
select t.blocked(format($q$insert into storage.objects (bucket_id, name) values ('some-other-bucket', %L || '/a.jpg')$q$, t.eq('EEE-ELX-DSO-001')), 'unknown bucket is rejected');
select t.allowed(format($q$insert into storage.objects (bucket_id, name) values ('inspection-evidence', %L || '/report.pdf')$q$, t.eq('EEE-ELX-DSO-001')), 'technician uploads inspection evidence for their lab');
reset role;

-- Anonymous visitors now see the new media row through the public view.
set role anon;
select t.rows_are('select 1 from public.public_equipment_media', 1, 'public media view shows the new photo');
select t.blocked($q$select * from storage.objects$q$, 'anon cannot list storage objects');
reset role;

-- =====================================================================
-- Second technician (Control Lab) cannot touch the first technician's lab
-- =====================================================================
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000003', false);
set role authenticated;
select t.affects($q$update public.equipment set location_detail = 'Hacked' where asset_id = 'EEE-ELX-DSO-001'$q$, 0, 'technician of another lab cannot edit Electronics equipment');
select t.affects($q$update public.equipment set location_detail = 'Bench 5' where asset_id = 'EEE-CTL-MMB-001'$q$, 1, 'technician edits equipment in their own lab (Control)');
select t.blocked(format($q$insert into storage.objects (bucket_id, name) values ('equipment-media', %L || '/b.jpg')$q$, t.eq('EEE-ELX-DSO-001')), 'storage upload to another lab is rejected');
reset role;

-- =====================================================================
-- Lecturer: read-only until the department switches editing on
-- =====================================================================
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000004', false);
set role authenticated;
select t.rows_are('select 1 from public.equipment', 6, 'lecturer reads all labs');
select t.rows_are('select 1 from public.inspections', 1, 'lecturer reads inspection history');
select t.affects($q$update public.equipment set location_detail = 'Lecturer edit' where asset_id = 'EEE-ELX-DSO-001'$q$, 0, 'lecturer cannot edit by default');
select t.blocked(format($q$insert into public.equipment (asset_id, name, category_id, lab_id) values ('EEE-ELX-DSO-077', 'Lecturer add', %L, %L)$q$, t.cat('DSO'), t.lab('ELX')), 'lecturer cannot add equipment by default');
select t.blocked(format($q$insert into public.inspections (equipment_id, inspected_by, result) values (%L, 'a0000000-0000-0000-0000-000000000004', 'pass')$q$, t.eq('EEE-ELX-DSO-001')), 'lecturer cannot record inspections by default');
reset role;

update public.app_settings set value = 'true' where key = 'lecturers_can_edit';

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000004', false);
set role authenticated;
select t.affects($q$update public.equipment set location_detail = 'Lecturer edit' where asset_id = 'EEE-ELX-DSO-001'$q$, 1, 'lecturer can edit once the department enables it');
select t.affects($q$delete from public.equipment where asset_id = 'EEE-ELX-DSO-001'$q$, 0, 'lecturer still cannot delete');
reset role;
update public.app_settings set value = 'false' where key = 'lecturers_can_edit';

-- =====================================================================
-- Admin
-- =====================================================================
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000001', false);
set role authenticated;
select t.rows_are('select 1 from public.profiles', 6, 'admin reads all profiles');
select t.affects($q$update public.profiles set role = 'technician', approved_at = now(), approved_by = auth.uid() where id = 'a0000000-0000-0000-0000-000000000005'$q$, 1, 'admin approves a pending account');
select t.allowed($q$insert into public.lab_assignments (user_id, lab_id) select 'a0000000-0000-0000-0000-000000000005', id from public.labs where code = 'ELM'$q$, 'admin assigns a lab');
select t.affects($q$update public.app_settings set value = 'true' where key = 'lecturers_can_edit'$q$, 1, 'admin changes settings');
select t.affects($q$update public.app_settings set value = 'false' where key = 'lecturers_can_edit'$q$, 1, 'admin changes settings back');
select t.allowed($q$insert into public.labs (code, name, sort_order) values ('NEW', 'New Lab', 7)$q$, 'admin adds a lab');
select t.allowed($q$insert into public.categories (code, name, sort_order) values ('OSC', 'Spectrum Analyzer', 8)$q$, 'admin adds a category');
select t.rows_are($q$select 1 from public.audit_log where table_name = 'profiles' and action = 'UPDATE' and record_id = 'a0000000-0000-0000-0000-000000000005' and new_data ->> 'role' = 'technician' and old_data ->> 'role' = 'pending' and changed_by = 'a0000000-0000-0000-0000-000000000001'$q$, 1, 'audit log records who approved an account and the role change (visible to admin)');
select t.affects($q$delete from public.profiles where id = 'a0000000-0000-0000-0000-000000000001'$q$, 0, 'admin cannot delete their own account');
select t.affects($q$delete from public.equipment where asset_id = 'EEE-ELX-DSO-002'$q$, 1, 'admin can delete equipment');
select t.rows_are($q$select 1 from public.audit_log where table_name = 'equipment' and action = 'DELETE' and old_data ->> 'asset_id' = 'EEE-ELX-DSO-002' and changed_by = 'a0000000-0000-0000-0000-000000000001'$q$, 1, 'deleting equipment is audited with who and what');
select t.rows_are('select 1 from public.problem_reports', 1, 'admin can read problem reports');
select t.affects($q$update public.problem_reports set status = 'resolved'$q$, 1, 'staff can resolve problem reports');
reset role;

-- The newly approved technician (Elementary Lab) now has the right access.
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000005', false);
set role authenticated;
select t.rows_are('select 1 from public.equipment', 5, 'approved user now reads equipment');
select t.blocked(format($q$insert into public.equipment (asset_id, name, category_id, lab_id) values ('EEE-ELX-DSO-078', 'Not my lab', %L, %L)$q$, t.cat('DSO'), t.lab('ELX')), 'approved technician is still limited to assigned labs');
select t.allowed(format($q$insert into public.equipment (asset_id, name, category_id, lab_id) values ('EEE-ELM-DSO-001', 'My lab', %L, %L)$q$, t.cat('DSO'), t.lab('ELM')), 'approved technician can add to their assigned lab');
reset role;

-- Deleting an equipment item removes its media and inspections with it (cascade).
do $$ begin
  if exists (select 1 from public.equipment_media where equipment_id not in (select id from public.equipment)) then
    raise exception 'FAIL - orphaned media rows';
  end if;
  raise notice 'ok - no orphaned media after equipment deletion';
end $$;

select 'ALL RULE TESTS PASSED' as result;

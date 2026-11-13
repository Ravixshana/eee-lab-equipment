-- =====================================================================
-- Migration 3: storage buckets and policies
--
--   equipment-media     PUBLIC read (photos and videos are shown to students)
--   inspection-evidence PRIVATE (signed-in staff only)
--
-- Files are stored as "<equipment-id>/<random-name>.<ext>". Only staff who
-- may edit that equipment's lab can upload or delete there.
-- The bucket settings also enforce allowed types and size limits.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('equipment-media', 'equipment-media', true, 52428800,
   array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']),
  ('inspection-evidence', 'inspection-evidence', false, 10485760,
   array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- equipment-media
create policy "equipment media: staff read" on storage.objects
  for select to authenticated
  using (bucket_id = 'equipment-media' and public.is_staff());

create policy "equipment media: editors upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'equipment-media' and public.can_edit_equipment_path(name));

create policy "equipment media: editors delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'equipment-media' and public.can_edit_equipment_path(name));

-- inspection-evidence
create policy "evidence: staff read" on storage.objects
  for select to authenticated
  using (bucket_id = 'inspection-evidence' and public.is_staff());

create policy "evidence: editors upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'inspection-evidence' and public.can_edit_equipment_path(name));

create policy "evidence: editors delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'inspection-evidence' and public.can_edit_equipment_path(name));

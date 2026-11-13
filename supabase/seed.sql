-- =====================================================================
-- Seed data: the six labs and the initial categories from the proposal.
-- Safe to run once on a fresh project. Codes are used in asset IDs:
--   EEE-<LAB CODE>-<CATEGORY CODE>-<number>   e.g. EEE-ELX-DSO-001
-- Confirm the codes with the department BEFORE printing any labels.
-- =====================================================================

insert into public.labs (code, name, sort_order) values
  ('ELX', 'Electronics Lab',   1),
  ('ELM', 'Elementary Lab',    2),
  ('CTL', 'Control Lab',       3),
  ('MCH', 'Machine Lab',       4),
  ('COM', 'Communication Lab', 5),
  ('RFL', 'RF Lab',            6)
on conflict (code) do nothing;

insert into public.categories (code, name, sort_order) values
  ('DSO', 'Digital Storage Oscilloscope', 1),
  ('PSU', 'DC Power Supply',              2),
  ('FGN', 'Function Generator',           3),
  ('MMB', 'Multimeter (bench-top)',       4),
  ('MMD', 'Multimeter (digital)',         5),
  ('MMA', 'Multimeter (analog)',          6),
  ('OTH', 'Other',                        7)
on conflict (code) do nothing;

-- Optional: set the allowed sign-up domain(s) here, or later in Admin > Settings.
-- update public.app_settings set value = 'univ.example.ac.lk' where key = 'allowed_email_domains';

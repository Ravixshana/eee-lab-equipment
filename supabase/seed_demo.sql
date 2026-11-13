-- =====================================================================
-- DEMO DATA ONLY. Run after seed.sql on a development project to try the
-- app. Do NOT run on production: these are not real instruments.
-- =====================================================================

insert into public.equipment (asset_id, name, category_id, serial_number, manufacturer, model, status, lab_id, location_detail, public_note)
select v.asset_id, v.name, c.id, v.serial, v.maker, v.model, v.status::public.equipment_status, l.id, v.place, v.note
from (values
  ('EEE-ELX-DSO-001', 'Digital Storage Oscilloscope', 'DSO', 'DEMO-0001', 'Demo Maker', 'DSO-100', 'available',         'ELX', 'Bench 1', null),
  ('EEE-ELX-PSU-001', 'DC Power Supply',              'PSU', 'DEMO-0002', 'Demo Maker', 'PS-30',   'in_use',            'ELX', 'Bench 2', null),
  ('EEE-ELX-FGN-001', 'Function Generator',           'FGN', 'DEMO-0003', 'Demo Maker', 'FG-10',   'under_maintenance', 'ELX', 'Shelf A', 'Output channel 2 is being repaired.'),
  ('EEE-CTL-MMB-001', 'Multimeter (bench-top)',       'MMB', 'DEMO-0004', 'Demo Maker', 'BM-6',    'available',         'CTL', 'Bench 4', null),
  ('EEE-MCH-MMA-001', 'Multimeter (analog)',          'MMA', 'DEMO-0005', 'Demo Maker', 'AM-2',    'out_of_service',    'MCH', 'Cabinet 1', 'Needle stuck. Do not use.')
) as v(asset_id, name, cat, serial, maker, model, status, lab, place, note)
join public.categories c on c.code = v.cat
join public.labs l on l.code = v.lab
on conflict (asset_id) do nothing;

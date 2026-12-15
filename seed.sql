-- Fiktivní demo data: 3 nemocnice, 8 lékařů, 15 služeb v různých stavech.
-- Seed účty nemají přihlášení (user_id 'seed-…'). Data služeb jsou relativní k dnešku.
-- Opakované spuštění nic nezdvojí a vrátí tyto záznamy do výchozího stavu (ON CONFLICT DO UPDATE).
-- Spouštět ručně: npm run db:seed; jednou denně ho spouští i obnova demo dat (lib/demo-data.ts).

INSERT INTO hospitals (id, user_id, name, department, contact_name, phone, email, city, region) VALUES
  ('10000000-0000-4000-8000-000000000001', 'seed-h1', 'Nemocnice Horní Lhota', 'Chirurgické oddělení', 'MUDr. Petr Vzorový', '+420 600 100 001', 'chirurgie@horni-lhota.example', 'Horní Lhota', 'Vysočina'),
  ('10000000-0000-4000-8000-000000000002', 'seed-h2', 'Městská nemocnice Dolní Ves', 'Interní oddělení', 'Bc. Eva Ukázková', '+420 600 100 002', 'interna@dolni-ves.example', 'Dolní Ves', 'Plzeňský'),
  ('10000000-0000-4000-8000-000000000003', 'seed-h3', 'Oblastní nemocnice Zelený Důl', 'Dětské oddělení', 'MUDr. Karel Fiktivní', '+420 600 100 003', 'pediatrie@zeleny-dul.example', 'Zelený Důl', 'Jihočeský')
ON CONFLICT (id) DO UPDATE SET user_id = EXCLUDED.user_id, name = EXCLUDED.name, department = EXCLUDED.department,
  contact_name = EXCLUDED.contact_name, phone = EXCLUDED.phone, email = EXCLUDED.email, city = EXCLUDED.city, region = EXCLUDED.region;

INSERT INTO doctors (id, user_id, name, specialty, attested, attested_year, phone, email, city, note, terms_accepted, approved) VALUES
  ('20000000-0000-4000-8000-000000000001', 'seed-d1', 'MUDr. Anna Horská', 'Chirurgie', true, 2015, '+420 700 200 001', 'anna@lekar.example', 'Praha', '', true, true),
  ('20000000-0000-4000-8000-000000000002', 'seed-d2', 'MUDr. Bohumil Pokusný', 'Interna', true, 2010, '+420 700 200 002', 'bohumil@lekar.example', 'Plzeň', 'Jen víkendy', true, true),
  ('20000000-0000-4000-8000-000000000003', 'seed-d3', 'MUDr. Cyril Smyšlený', 'ARO', true, 2018, '+420 700 200 003', 'cyril@lekar.example', 'Brno', '', true, true),
  ('20000000-0000-4000-8000-000000000004', 'seed-d4', 'MUDr. Dana Příkladná', 'Pediatrie', false, NULL, '+420 700 200 004', 'dana@lekar.example', 'České Budějovice', '', true, true),
  ('20000000-0000-4000-8000-000000000005', 'seed-d5', 'MUDr. Emil Vymyšlený', 'Chirurgie', false, NULL, '+420 700 200 005', 'emil@lekar.example', 'Jihlava', '', true, false),
  ('20000000-0000-4000-8000-000000000006', 'seed-d6', 'MUDr. Františka Lipová', 'Gynekologie a porodnictví', true, 2012, '+420 700 200 006', 'frantiska@lekar.example', 'Praha', '', true, true),
  ('20000000-0000-4000-8000-000000000007', 'seed-d7', 'MUDr. Gustav Neskutečný', 'Interna', true, 2008, '+420 700 200 007', 'gustav@lekar.example', 'Klatovy', '', true, false),
  ('20000000-0000-4000-8000-000000000008', 'seed-d8', 'MUDr. Hana Nápadná', 'LSPP', true, 2016, '+420 700 200 008', 'hana@lekar.example', 'Tábor', '', true, true)
ON CONFLICT (id) DO UPDATE SET user_id = EXCLUDED.user_id, name = EXCLUDED.name, specialty = EXCLUDED.specialty, attested = EXCLUDED.attested,
  attested_year = EXCLUDED.attested_year, phone = EXCLUDED.phone, email = EXCLUDED.email, city = EXCLUDED.city, note = EXCLUDED.note,
  terms_accepted = EXCLUDED.terms_accepted, approved = EXCLUDED.approved;

INSERT INTO shifts (id, hospital_id, specialty, attestation_req, position, date, time_from, time_to, rate_type, rate, doctor_rate, note, status) VALUES
  -- volné
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Chirurgie', 'attested', 1, current_date + 7, '18:00', '06:00', 'hour', 650, 550, 'Noční služba, ubytování zajištěno', 'free'),
  ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'Chirurgie', 'supervised', 2, current_date + 9, '07:00', '19:00', 'hour', 450, 350, '', 'free'),
  ('30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'Interna', 'both', 1, current_date + 12, '15:30', '07:00', 'fixed', 9500, 8500, 'Víkendová služba', 'free'),
  ('30000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', 'Interna', 'attested', 1, current_date + 20, '18:00', '06:00', 'hour', 600, 500, '', 'free'),
  ('30000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000003', 'Pediatrie', 'attested', 1, current_date + 14, '19:00', '07:00', 'hour', 620, 520, '', 'free'),
  ('30000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000003', 'LSPP', 'both', 1, current_date + 5, '08:00', '20:00', 'fixed', 7000, 6000, 'LSPP pro děti a dorost', 'free'),
  -- rezervované (čekají na potvrzení)
  ('30000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000001', 'Chirurgie', 'supervised', 2, current_date + 10, '18:00', '06:00', 'hour', 480, 380, '', 'reserved'),
  ('30000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000002', 'Interna', 'attested', 1, current_date + 8, '18:00', '06:00', 'hour', 600, 500, '', 'reserved'),
  -- potvrzené
  ('30000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000001', 'ARO', 'attested', 1, current_date + 3, '07:00', '07:00', 'fixed', 14000, 13000, '24h služba', 'confirmed'),
  ('30000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000003', 'Pediatrie', 'supervised', 2, current_date - 1, '19:00', '07:00', 'hour', 500, 400, '', 'confirmed'),
  -- odsloužené
  ('30000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000001', 'Chirurgie', 'attested', 1, current_date - 3, '18:00', '06:00', 'hour', 650, 550, '', 'done'),
  ('30000000-0000-4000-8000-000000000012', '10000000-0000-4000-8000-000000000002', 'Interna', 'attested', 1, current_date - 2, '18:00', '06:00', 'hour', 600, 500, '', 'done'),
  ('30000000-0000-4000-8000-000000000013', '10000000-0000-4000-8000-000000000003', 'LSPP', 'both', 1, current_date - 4, '08:00', '20:00', 'fixed', 7000, 6000, '', 'done'),
  -- neproběhla a zrušená
  ('30000000-0000-4000-8000-000000000014', '10000000-0000-4000-8000-000000000002', 'Interna', 'attested', 1, current_date - 6, '18:00', '06:00', 'hour', 600, 500, '', 'missed'),
  ('30000000-0000-4000-8000-000000000015', '10000000-0000-4000-8000-000000000003', 'Gynekologie a porodnictví', 'attested', 1, current_date + 15, '18:00', '06:00', 'hour', 700, 600, '', 'cancelled')
ON CONFLICT (id) DO UPDATE SET hospital_id = EXCLUDED.hospital_id, specialty = EXCLUDED.specialty, attestation_req = EXCLUDED.attestation_req,
  position = EXCLUDED.position, date = EXCLUDED.date, time_from = EXCLUDED.time_from, time_to = EXCLUDED.time_to, rate_type = EXCLUDED.rate_type,
  rate = EXCLUDED.rate, doctor_rate = EXCLUDED.doctor_rate, note = EXCLUDED.note, status = EXCLUDED.status;

-- Rezervace fiktivních služeb mimo seed (kdokoli si je vzal) se zruší, ať jde seed nahrát znovu.
DELETE FROM shift_claims WHERE shift_id::text LIKE '30000000-%' AND id::text NOT LIKE '40000000-%';

INSERT INTO shift_claims (id, shift_id, doctor_id, status) VALUES
  ('40000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000007', '20000000-0000-4000-8000-000000000005', 'active'),
  ('40000000-0000-4000-8000-000000000008', '30000000-0000-4000-8000-000000000008', '20000000-0000-4000-8000-000000000002', 'active'),
  ('40000000-0000-4000-8000-000000000009', '30000000-0000-4000-8000-000000000009', '20000000-0000-4000-8000-000000000003', 'active'),
  ('40000000-0000-4000-8000-000000000010', '30000000-0000-4000-8000-000000000010', '20000000-0000-4000-8000-000000000004', 'active'),
  ('40000000-0000-4000-8000-000000000011', '30000000-0000-4000-8000-000000000011', '20000000-0000-4000-8000-000000000001', 'active'),
  ('40000000-0000-4000-8000-000000000012', '30000000-0000-4000-8000-000000000012', '20000000-0000-4000-8000-000000000002', 'active'),
  ('40000000-0000-4000-8000-000000000013', '30000000-0000-4000-8000-000000000013', '20000000-0000-4000-8000-000000000008', 'active'),
  ('40000000-0000-4000-8000-000000000014', '30000000-0000-4000-8000-000000000014', '20000000-0000-4000-8000-000000000007', 'active')
ON CONFLICT (id) DO UPDATE SET shift_id = EXCLUDED.shift_id, doctor_id = EXCLUDED.doctor_id, status = EXCLUDED.status;

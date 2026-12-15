-- THANAFUS 7.0 — Official Real Data Seed from Rules PDF & Manual
-- Run this in Supabase SQL Editor AFTER running supabase/schema.sql.

-- 1. Sectors (2 Official Sectors)
insert into sectors (name, slug, sort_order) values
  ('Hifz', 'hifz', 1),
  ('Dawa', 'dawa', 2)
on conflict (slug) do nothing;

-- 2. All 40 Official Hifz Colleges (Gateways 1, 2, 3)
insert into colleges (number, name, city, sector_id, color) values
  -- GATEWAY 1 @ AZHIYUR (DEC 26)
  (1, 'Darul Furqan Islamic Academy Kakkad', 'Kakkad (Gateway 1)', (select id from sectors where slug='hifz'), '#1E2A78'),
  (2, 'Darurahma Hifz College-Mankadavu', 'Mankadavu (Gateway 1)', (select id from sectors where slug='hifz'), '#E85432'),
  (3, 'Nusrathul Islam Thahfeezul Quran College Onjiyam', 'Onjiyam (Gateway 1)', (select id from sectors where slug='hifz'), '#1D9FD8'),
  (4, 'Nurul Islam Hifz College Beenachi', 'Beenachi (Gateway 1)', (select id from sectors where slug='hifz'), '#F5A623'),
  (5, 'Al Ihsan Hifz College Karuvanpoyl', 'Karuvanpoyl (Gateway 1)', (select id from sectors where slug='hifz'), '#1E2A78'),
  (6, 'Shamsul Ulama Hifzul Quran Academy Pothamkandam', 'Pothamkandam (Gateway 1)', (select id from sectors where slug='hifz'), '#E85432'),
  (7, 'Zainiyya Hifzul Quran College Memattupara, Vengara', 'Vengara (Gateway 1)', (select id from sectors where slug='hifz'), '#1D9FD8'),
  (8, 'Nurul Islam Hifz College Kanjirode', 'Kanjirode (Gateway 1)', (select id from sectors where slug='hifz'), '#F5A623'),
  (9, 'CH Memorial Thahfeelul Quran College Nadakkavu', 'Nadakkavu (Gateway 1)', (select id from sectors where slug='hifz'), '#1E2A78'),
  (10, 'Thanveerul Islam Hifz College Villyapalli', 'Villyapalli (Gateway 1)', (select id from sectors where slug='hifz'), '#E85432'),
  (11, 'Darussalam Thahfeezul Quran College Azhiyur', 'Azhiyur (Gateway 1)', (select id from sectors where slug='hifz'), '#1D9FD8'),
  (12, 'Shamsul Ulama Edu Zone Thahfeezul Quran College Chemmannur', 'Chemmannur (Gateway 1)', (select id from sectors where slug='hifz'), '#F5A623'),
  (13, 'Ansar Moral and Research Center, Memunda, Vadakara', 'Vadakara (Gateway 1)', (select id from sectors where slug='hifz'), '#1E2A78'),

  -- GATEWAY 2 @ ATHINHAL (JAN 10)
  (14, 'Umarali Shihab Thangal Memorial Hifz College Tirur', 'Tirur (Gateway 2)', (select id from sectors where slug='hifz'), '#E85432'),
  (15, 'Darussalam Thahfeelul Quran College Idiyangara', 'Idiyangara (Gateway 2)', (select id from sectors where slug='hifz'), '#1D9FD8'),
  (16, 'VMM Hifz College Palottupally', 'Palottupally (Gateway 2)', (select id from sectors where slug='hifz'), '#F5A623'),
  (17, 'PMSAPT Memorial Hifz College Keezhur', 'Keezhur (Gateway 2)', (select id from sectors where slug='hifz'), '#1E2A78'),
  (18, 'K.K. Hazrath Memorial Thahfeezul Quran College Ambalavayal', 'Ambalavayal (Gateway 2)', (select id from sectors where slug='hifz'), '#E85432'),
  (19, 'C.H Muhammed Koya Memorial Thahfeezul Quran College Vadanappalli', 'Vadanappalli (Gateway 2)', (select id from sectors where slug='hifz'), '#1D9FD8'),
  (20, 'Darussalam Thahfeelul Quran College Koyilandy', 'Koyilandy (Gateway 2)', (select id from sectors where slug='hifz'), '#F5A623'),
  (21, 'Badriyya Hifz College Mudavanthery', 'Mudavanthery (Gateway 2)', (select id from sectors where slug='hifz'), '#1E2A78'),
  (22, 'AUM Hifz College Puvvattu Parambu', 'Puvvattu Parambu (Gateway 2)', (select id from sectors where slug='hifz'), '#E85432'),
  (23, 'PPIMM Academy Pullalur', 'Pullalur (Gateway 2)', (select id from sectors where slug='hifz'), '#1D9FD8'),
  (24, 'Al Huda Hifz College Pathiyarakkara', 'Pathiyarakkara (Gateway 2)', (select id from sectors where slug='hifz'), '#F5A623'),
  (25, 'Khaleefa Abubakker Sidheeque (R) Hifzul Quran College Erumad', 'Erumad (Gateway 2)', (select id from sectors where slug='hifz'), '#1E2A78'),
  (26, 'Jalal Masthan Sayyid Muhammad Moula Thahfeezul Quran College Bunder Manglore', 'Mangalore (Gateway 2)', (select id from sectors where slug='hifz'), '#E85432'),

  -- GATEWAY 3 @ ALAKKODE (JAN 17)
  (27, 'P Ahamed Kutty Musliyar Memorial Hifz College Pullara', 'Pullara (Gateway 3)', (select id from sectors where slug='hifz'), '#1D9FD8'),
  (28, 'Sayyid Muhammed Ali Shihab Thangal Memorial Hifz College Neerchal', 'Neerchal (Gateway 3)', (select id from sectors where slug='hifz'), '#F5A623'),
  (29, 'Darussalam Thahfeelul Quran College Varakkal', 'Varakkal (Gateway 3)', (select id from sectors where slug='hifz'), '#1E2A78'),
  (30, 'Thameemul Answari Thahfeelul Quran College Parappalli', 'Parappalli (Gateway 3)', (select id from sectors where slug='hifz'), '#E85432'),
  (31, 'Nurul Quran Hifz College Kadiyangad', 'Kadiyangad (Gateway 3)', (select id from sectors where slug='hifz'), '#1D9FD8'),
  (32, 'Sayyid Kunjikkoya Thangal Hifz College Ponmundam', 'Ponmundam (Gateway 3)', (select id from sectors where slug='hifz'), '#F5A623'),
  (33, 'Sayid Muhammed Maula Quran Academy Mattemmal', 'Mattemmal (Gateway 3)', (select id from sectors where slug='hifz'), '#1E2A78'),
  (34, 'Shamsul Ulama Academy Parampayi', 'Parampayi (Gateway 3)', (select id from sectors where slug='hifz'), '#E85432'),
  (35, 'Al Roula Hifzul Quran College Eramangalam', 'Eramangalam (Gateway 3)', (select id from sectors where slug='hifz'), '#1D9FD8'),
  (36, 'KP Mariyoma Memorial Darussalam Thahfeelul Quran College Elankammal', 'Elankammal (Gateway 3)', (select id from sectors where slug='hifz'), '#F5A623'),
  (37, '17 Shuhada Hifz College Ramanthali', 'Ramanthali (Gateway 3)', (select id from sectors where slug='hifz'), '#1E2A78'),
  (38, 'Ihya Ulumudheen Hifz College Alakkode', 'Alakkode (Gateway 3)', (select id from sectors where slug='hifz'), '#E85432'),
  (39, 'Badriya Thahfeezul Quran College Narath', 'Narath (Gateway 3)', (select id from sectors where slug='hifz'), '#1D9FD8'),
  (40, 'Sayyid Mohammed Attakkoya Thangal Al-Bukhari Quran Study Centre', 'Calicut (Gateway 3)', (select id from sectors where slug='hifz'), '#F5A623')
on conflict (number) do nothing;

-- 3. All 28 Official Programs / Events (Junior 1-11, Senior 12-21, General 22-28)
insert into events (code, name, category, event_type, participation_type, min_participants, max_participants, max_entries_per_team, max_marks, criteria, status, venue, scheduled_at) values
  -- JUNIOR (1 - 11)
  ('TF-01', 'Qiraath (Junior)', 'Junior', 'stage', 'individual', 1, 1, 1, 100, '[{"name":"Tharteel & Tajweed","max":30},{"name":"Style & Fluency","max":25},{"name":"Pronunciation","max":25},{"name":"Start & End","max":20}]', 'upcoming', 'Main Stage', '2:30 + 1 min'),
  ('TF-02', 'Hifz 4 Juz (Junior - 1st Year)', 'Junior', 'stage', 'individual', 1, 1, 1, 100, '[{"name":"Memory","max":40},{"name":"Tajweed","max":30},{"name":"Pronunciation","max":20},{"name":"Style","max":10}]', 'upcoming', 'Hifz Hall', '10 min'),
  ('TF-03', 'Hifz 10 Juz (Junior)', 'Junior', 'stage', 'individual', 1, 1, 1, 100, '[{"name":"Memory","max":40},{"name":"Tajweed","max":30},{"name":"Pronunciation","max":20},{"name":"Style","max":10}]', 'upcoming', 'Hifz Hall', '10 min'),
  ('TF-04', 'Vaank / Adhan (Junior)', 'Junior', 'stage', 'individual', 1, 1, 1, 100, '[{"name":"Pronunciation","max":30},{"name":"Tajweed","max":30},{"name":"Adab","max":20},{"name":"Style","max":20}]', 'upcoming', 'Main Stage', '4 min'),
  ('TF-05', 'Arabic Song (Junior)', 'Junior', 'stage', 'individual', 1, 1, 1, 100, '[{"name":"Language Purity","max":25},{"name":"Presentation","max":25},{"name":"Shruthi & Thalam","max":25},{"name":"Bhavam","max":25}]', 'upcoming', 'Main Stage', '4+1 min'),
  ('TF-06', 'Madhunnubi Song (Junior)', 'Junior', 'stage', 'individual', 1, 1, 1, 100, '[{"name":"Language Purity","max":25},{"name":"Presentation","max":25},{"name":"Shruthi & Thalam","max":25},{"name":"Bhavam","max":25}]', 'upcoming', 'Stage 2', '4+1 min'),
  ('TF-07', 'Mappilappattu (Junior)', 'Junior', 'stage', 'individual', 1, 1, 1, 100, '[{"name":"Presentation","max":25},{"name":"Shruthi & Thalam","max":25},{"name":"Bhavam","max":25},{"name":"Ragam","max":25}]', 'upcoming', 'Stage 2', '4+1 min'),
  ('TF-08', 'Malayalam Speech (Junior)', 'Junior', 'stage', 'individual', 1, 1, 1, 100, '[{"name":"Language & Clarity","max":30},{"name":"Content Depth","max":30},{"name":"Delivery & Voice","max":25},{"name":"Impact","max":15}]', 'upcoming', 'Main Stage', '4+1 min'),
  ('TF-09', 'Kathakathanam / Storytelling (Junior)', 'Junior', 'stage', 'individual', 1, 1, 1, 100, '[{"name":"Theme Expression","max":30},{"name":"Voice Modulation","max":25},{"name":"Memory","max":25},{"name":"Expression","max":20}]', 'upcoming', 'Stage 2', '3+1 min'),
  ('TF-10', 'Pencil Drawing (Junior)', 'Junior', 'non-stage', 'individual', 1, 1, 1, 100, '[{"name":"Imagination","max":25},{"name":"Clarity","max":25},{"name":"Theme Relevance","max":25},{"name":"Shading","max":25}]', 'upcoming', 'Art Hall', '30 min'),
  ('TF-11', 'Handwriting Malayalam (Junior)', 'Junior', 'non-stage', 'individual', 1, 1, 1, 100, '[{"name":"Artistry","max":30},{"name":"Precision","max":25},{"name":"Clarity","max":25},{"name":"Completion & Speed","max":20}]', 'upcoming', 'Writing Hall', '10 min'),

  -- SENIOR (12 - 21)
  ('TF-12', 'Qiraath (Senior)', 'Senior', 'stage', 'individual', 1, 1, 1, 100, '[{"name":"Tharteel & Tajweed","max":30},{"name":"Style & Fluency","max":25},{"name":"Pronunciation","max":25},{"name":"Start & End","max":20}]', 'upcoming', 'Main Stage', '2:30 + 1 min'),
  ('TF-13', 'Hifz 15 Juz (Senior)', 'Senior', 'stage', 'individual', 1, 1, 1, 100, '[{"name":"Memory","max":40},{"name":"Tajweed","max":30},{"name":"Pronunciation","max":20},{"name":"Style","max":10}]', 'upcoming', 'Hifz Hall', '10 min'),
  ('TF-14', 'Hifz 30 Juz (Senior)', 'Senior', 'stage', 'individual', 1, 1, 1, 100, '[{"name":"Memory","max":40},{"name":"Tajweed","max":30},{"name":"Pronunciation","max":20},{"name":"Style","max":10}]', 'upcoming', 'Hifz Hall', '10 min'),
  ('TF-15', 'Vaank / Adhan (Senior)', 'Senior', 'stage', 'individual', 1, 1, 1, 100, '[{"name":"Pronunciation","max":30},{"name":"Tajweed","max":30},{"name":"Adab","max":20},{"name":"Style","max":20}]', 'upcoming', 'Main Stage', '4 min'),
  ('TF-16', 'Arabic Song (Senior)', 'Senior', 'stage', 'individual', 1, 1, 1, 100, '[{"name":"Language Purity","max":25},{"name":"Presentation","max":25},{"name":"Shruthi & Thalam","max":25},{"name":"Bhavam","max":25}]', 'upcoming', 'Main Stage', '4+1 min'),
  ('TF-17', 'Madhunnubi Song (Senior)', 'Senior', 'stage', 'individual', 1, 1, 1, 100, '[{"name":"Language Purity","max":25},{"name":"Presentation","max":25},{"name":"Shruthi & Thalam","max":25},{"name":"Bhavam","max":25}]', 'upcoming', 'Stage 2', '4+1 min'),
  ('TF-18', 'Mappilappattu (Senior)', 'Senior', 'stage', 'individual', 1, 1, 1, 100, '[{"name":"Presentation","max":25},{"name":"Shruthi & Thalam","max":25},{"name":"Bhavam","max":25},{"name":"Ragam","max":25}]', 'upcoming', 'Stage 2', '4+1 min'),
  ('TF-19', 'Malayalam Speech (Senior)', 'Senior', 'stage', 'individual', 1, 1, 1, 100, '[{"name":"Language & Clarity","max":30},{"name":"Content Depth","max":30},{"name":"Delivery & Voice","max":25},{"name":"Impact","max":15}]', 'upcoming', 'Main Stage', '4+1 min'),
  ('TF-20', 'Thalashe Kalimath (Senior)', 'Senior', 'non-stage', 'individual', 1, 1, 1, 100, '[{"name":"Precision","max":35},{"name":"Clarity","max":35},{"name":"Completion","max":30}]', 'upcoming', 'Writing Hall', '10 min'),
  ('TF-21', 'Handwriting English (Senior)', 'Senior', 'non-stage', 'individual', 1, 1, 1, 100, '[{"name":"Artistry","max":30},{"name":"Precision","max":25},{"name":"Clarity","max":25},{"name":"Completion & Speed","max":20}]', 'upcoming', 'Writing Hall', '10 min'),

  -- GENERAL (22 - 28)
  ('TF-22', 'Sanghaganam / Group Song (General)', 'General', 'stage', 'group', 3, 3, 1, 100, '[{"name":"Presentation","max":25},{"name":"Shruthi & Thalam","max":25},{"name":"Layam","max":25},{"name":"Swara Harmony","max":25}]', 'upcoming', 'Main Stage', '4+1 min'),
  ('TF-23', 'Kathaprasangam (General)', 'General', 'stage', 'group', 2, 2, 1, 100, '[{"name":"Theme & Language","max":35},{"name":"Expression & Gesture","max":35},{"name":"Rhythm & Flow","max":30}]', 'upcoming', 'Main Stage', '9+2 min'),
  ('TF-24', 'Burda Alapanam (General)', 'General', 'stage', 'group', 5, 5, 1, 100, '[{"name":"Language & Devotion","max":35},{"name":"Shruthi & Thalam","max":35},{"name":"Group Harmony","max":30}]', 'upcoming', 'Main Stage', '8+2 min'),
  ('TF-25', 'Quran Talent / Quiz (General)', 'General', 'stage', 'group', 3, 3, 1, 100, '[{"name":"Quranic Knowledge","max":80},{"name":"General Knowledge","max":20}]', 'upcoming', 'Quiz Arena', '45 min'),
  ('TF-26', 'Quran Vismaya Virunnu (General)', 'General', 'stage', 'group', 3, 3, 1, 100, '[{"name":"Style & Voice","max":35},{"name":"Tajweed Precision","max":35},{"name":"Harmony","max":30}]', 'upcoming', 'Main Stage', '5+2 min'),
  ('TF-27', 'Muqara''a (General)', 'General', 'stage', 'group', 3, 3, 1, 100, '[{"name":"Qiraath & Tajweed","max":50},{"name":"Surah & Juz Recall","max":50}]', 'upcoming', 'Hifz Hall', '15 min'),
  ('TF-28', 'Rasmul Quran (General)', 'General', 'non-stage', 'individual', 1, 1, 1, 100, '[{"name":"Rasmul Uthmani Rules","max":40},{"name":"Precision","max":30},{"name":"Clarity & Completion","max":30}]', 'upcoming', 'Writing Hall', '15 min')
on conflict (code) do nothing;

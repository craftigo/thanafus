-- Generated after the auth accounts were created. Run after lockdown.sql.
-- Maps each Supabase auth user to the admin allow list or to its college.

insert into public.app_admins (user_id, note)
values ('ff8611bb-1f95-4b88-a06e-fc6c2f182d61', 'Thanafus super admin')
on conflict (user_id) do nothing;

insert into public.college_auth_users (user_id, college_id) values
  ('e49795ba-d2f3-45d9-823b-edfad16c9d1c', 'col-10'),
  ('7f978b94-7a8f-4a7a-ae6a-01448b545c02', 'col-11'),
  ('558290dd-2117-4bf2-8930-ae330a03e18c', 'col-12'),
  ('57631900-2541-4b84-8cd0-29860c9f1e5f', 'col-13'),
  ('7d6b3c18-fbf7-4107-abb1-faf12a353ac6', 'col-14'),
  ('34160472-508a-4264-bdf2-dc9945c27916', 'col-15'),
  ('6804c3e0-1535-43ce-b883-c21caa948e28', 'col-16'),
  ('7a3476a0-19ab-4bf9-a28e-9b43cfe87cc1', 'col-17'),
  ('3fd75049-c2d4-495f-8fd9-e4fa1ec1a5bb', 'col-18'),
  ('12d8d189-61e8-4ac0-9270-c01df01b6428', 'col-19'),
  ('45d2d820-adc5-4a65-b259-69ab52636a34', 'col-1'),
  ('c1c1ba80-2b4b-44dc-8b73-c7a78555e327', 'col-20'),
  ('0526dadd-69f6-4819-a285-81cf70661f6a', 'col-21'),
  ('e9e265af-6ccb-4205-9325-e894ddbf5719', 'col-22'),
  ('ac12ca69-9438-47c6-a12d-e61d26ced50a', 'col-23'),
  ('54ab35ab-cf11-4da2-b64a-54a4288549b7', 'col-24'),
  ('e51e5d2d-72e2-4ca7-9b95-20b93529cca3', 'col-25'),
  ('11025e10-7312-4a7a-b670-106a1c4a0bd5', 'col-26'),
  ('c93aa795-e119-437e-8451-3c8f32e516c9', 'col-27'),
  ('8d3538af-304d-4ff9-89ce-be6d1f1bb65f', 'col-28'),
  ('5da5acbd-140c-4294-91e7-edace2312962', 'col-29'),
  ('c833c169-8725-4e58-a63f-ed14b4fa9358', 'col-2'),
  ('8f0f3977-4f88-4e93-b0ad-9b882d2f9867', 'col-30'),
  ('aaf28ef8-2018-411f-8ee5-432e2216c488', 'col-31'),
  ('82f83cce-24c9-4605-99f8-e6647d614805', 'col-32'),
  ('438b4936-a4c8-4972-a320-a3933fb86f16', 'col-33'),
  ('8e69e44b-84c4-4b3f-939a-52d1b6deed30', 'col-34'),
  ('0178f535-934d-4dd6-8ee8-d9d0d10adac9', 'col-35'),
  ('ba75fa86-ecfb-4fe8-a797-9711c5925922', 'col-36'),
  ('de31a781-c259-48d5-a856-3704651349a1', 'col-37'),
  ('da4e6671-dfb3-4f20-a718-dae196d4a5ac', 'col-38'),
  ('dbfc55c9-3519-4edd-8c77-4d0573c744c1', 'col-39'),
  ('354cfa16-71db-4762-aaf6-a18dfcf82041', 'col-3'),
  ('d2ccb56b-3619-404b-a315-100a50522287', 'col-40'),
  ('0d620fb6-2868-4b86-8a83-616182cb3e57', 'col-4'),
  ('54698155-c5ad-4ac5-93d8-7b877ca725cb', 'col-5'),
  ('276a1bc9-c855-439c-950b-2bc1ebc19c1a', 'col-6'),
  ('d9f97e78-984d-471c-bf0f-6ab602caa666', 'col-7'),
  ('7a388c67-64e2-4346-8139-66fae2045d6b', 'col-8'),
  ('e24bd51a-1cc9-499b-be21-5188593a0a33', 'col-9')
on conflict (user_id) do update set college_id = excluded.college_id;

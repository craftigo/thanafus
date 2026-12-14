-- THANAFUS 7.0 — Supabase PostgreSQL Schema
-- Run this in Supabase SQL Editor when connecting your database.

create table if not exists sectors (
  id bigint generated always as identity primary key,
  name text not null unique,
  slug text not null unique,
  sort_order int not null default 0
);

create table if not exists colleges (
  id bigint generated always as identity primary key,
  number int not null unique,
  name text not null,
  city text,
  sector_id bigint references sectors(id) on delete set null,
  color text default '#1E2A78',
  created_at timestamptz default now()
);

create table if not exists events (
  id bigint generated always as identity primary key,
  code text not null unique,
  name text not null,
  category text not null,
  event_type text not null default 'stage',
  participation_type text not null default 'individual',
  min_participants int not null default 1,
  max_participants int not null default 1,
  max_entries_per_team int not null default 1,
  max_marks numeric not null default 100,
  criteria jsonb not null default '[]'::jsonb,
  status text not null default 'upcoming',
  results_published boolean not null default false,
  venue text,
  scheduled_at text,
  created_at timestamptz default now()
);

create table if not exists participants (
  id bigint generated always as identity primary key,
  college_id bigint references colleges(id) on delete cascade,
  name text not null,
  chest_no text unique,
  category text,
  photo text,
  qr_token text unique,
  checked_in_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists registrations (
  id bigint generated always as identity primary key,
  event_id bigint references events(id) on delete cascade,
  college_id bigint references colleges(id) on delete cascade,
  code_letter text not null,
  participant_names jsonb not null default '[]'::jsonb,
  participant_count int not null default 1,
  status text not null default 'registered',
  created_at timestamptz default now(),
  unique(event_id, code_letter)
);

create table if not exists scores (
  id bigint generated always as identity primary key,
  event_id bigint references events(id) on delete cascade,
  registration_id bigint references registrations(id) on delete cascade,
  judge_name text,
  marks jsonb not null default '{}'::jsonb,
  total numeric not null default 0,
  updated_at timestamptz default now()
);

create table if not exists penalties (
  id bigint generated always as identity primary key,
  college_id bigint references colleges(id) on delete cascade,
  points numeric not null default 0,
  reason text,
  revoked boolean not null default false,
  created_at timestamptz default now()
);

create table if not exists id_templates (
  college_id bigint primary key references colleges(id) on delete cascade,
  image text,
  width int default 1200,
  height int default 756,
  layout jsonb not null default '[]'::jsonb,
  updated_at timestamptz default now()
);

create table if not exists fest_users (
  id bigint generated always as identity primary key,
  username text not null unique,
  password_hash text not null,
  role text not null default 'leader',
  display_name text,
  college_id bigint references colleges(id) on delete set null,
  created_at timestamptz default now()
);

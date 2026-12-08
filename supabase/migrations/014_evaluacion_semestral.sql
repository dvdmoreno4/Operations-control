-- Migration 014: the administrator's discretionary evaluation is per semester (YYYY-H1 = Jan-Jun,
-- YYYY-H2 = Jul-Dec), one 0-100 score and a note per member and semester. It counts 25% of the
-- semester KPI. The monthly columns added by migration 013 are no longer used.
-- Safe to run more than once.

create table if not exists discretionary_evaluations (
  member_id uuid not null references members (id) on delete cascade,
  semester text not null check (semester ~ '^\d{4}-H[12]$'),
  score numeric(5, 2) not null check (score between 0 and 100),
  note text not null default '' check (length(note) <= 2000),
  updated_at timestamptz not null default now(),
  primary key (member_id, semester)
);

alter table discretionary_evaluations enable row level security;

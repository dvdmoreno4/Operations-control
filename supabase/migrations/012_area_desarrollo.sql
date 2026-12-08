-- Migration 012: second area of the company, "Desarrollo de software e IA", with its own floor plan
-- (20 workstations in rows, DEV-1 to DEV-20) and KPIs kept apart from Operaciones.
-- Safe to run more than once.

alter table departments add column if not exists area text not null default 'operaciones'
  check (area in ('operaciones', 'desarrollo'));

insert into departments (key, label, short, color, area)
values ('desarrollo_ia', 'Desarrollo de software e IA', 'Desarrollo e IA', '#06b6d4', 'desarrollo')
on conflict (key) do update set label = excluded.label, short = excluded.short, color = excluded.color, area = excluded.area;

insert into stations (id, department_key)
select 'DEV-' || n, 'desarrollo_ia' from generate_series(1, 20) as n
on conflict (id) do nothing;

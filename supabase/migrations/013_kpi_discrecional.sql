-- Migration 013: discretionary KPI, scored 0-100 by an administrator for each member and month.
-- Null = not evaluated that month (the central KPI then uses the other components).
-- Safe to run more than once.

alter table kpi_records add column if not exists score_discretionary numeric(5, 2)
  check (score_discretionary is null or score_discretionary between 0 and 100);
alter table kpi_records add column if not exists discretionary_note text not null default ''
  check (length(discretionary_note) <= 2000);

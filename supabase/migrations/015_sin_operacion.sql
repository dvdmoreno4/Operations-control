-- Migration 015: members "sin operación" (without trading) and investment recommendations.
-- A member flagged sin_operacion keeps their department but uses other KPIs:
--   Operadores externos sin operación: colaboración comercial 45%, proyectos 35%,
--     recomendaciones de inversión 15%, tiempo en pantalla 5%.
--   Other departments sin operación: proyectos 60%, recomendaciones 35%, tiempo en pantalla 5%.
-- Safe to run more than once.

alter table members add column if not exists sin_operacion boolean not null default false;

-- Colaboraciones comerciales done in the month (a KPI for Operadores externos sin operación).
alter table kpi_records add column if not exists commercial_done integer not null default 0 check (commercial_done >= 0);
-- Investment recommendations score of the month (0-100).
alter table kpi_records add column if not exists score_recommendations numeric(5, 2) not null default 0
  check (score_recommendations between 0 and 100);

create table if not exists investment_recommendations (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references members (id) on delete cascade,
  period date not null,
  asset text not null check (length(asset) between 1 and 80),
  description text not null default '' check (length(description) <= 2000),
  -- Return of the recommendation in %, null while there is no result yet.
  return_pct numeric(8, 2),
  created_at timestamptz not null default now()
);

create index if not exists investment_recommendations_member_period on investment_recommendations (member_id, period);

alter table investment_recommendations enable row level security;

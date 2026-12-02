-- Migration 011: research methodology of each project (approach and stages). Its completed stages
-- drive the project's progress: proposal up to 49%, accepted project from 50% to 74%.
-- Safe to run more than once.

alter table projects add column if not exists methodology jsonb not null default '{}';

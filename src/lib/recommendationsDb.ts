// Server-only helpers for investment recommendations.

import { ApiError, db, unwrap } from './api';
import { recomputeOperational } from './operational';
import { recommendationFromRow, recommendationScore, type InvestmentRecommendation } from './recommendations';

/** Message when migration 015 is not applied yet. */
export function recommendationsError(error: { message: string }): never {
  console.error(error.message);
  throw new ApiError(500, /investment_recommendations|score_recommendations/.test(error.message) ? 'Falta ejecutar la migración 015 en Supabase' : 'Error de base de datos');
}

/** The member's recommendations from January of `period`'s year up to the end of that year. */
export async function loadYearRecommendations(memberId: string, period: string): Promise<InvestmentRecommendation[]> {
  const year = period.slice(0, 4);
  const { data, error } = await db()
    .from('investment_recommendations')
    .select('*')
    .eq('member_id', memberId)
    .gte('period', `${year}-01-01`)
    .lte('period', `${year}-12-01`);
  if (error) {
    console.error(error.message);
    return [];
  }
  return (data ?? []).map(recommendationFromRow);
}

/**
 * Recomputes the member's recommendations score for a month (YYYY-MM) and writes it to that month's KPI.
 * The score is cumulative over the year, so the later months of the year that already have a KPI record
 * are recomputed too, as is the operational KPI (recommendations are part of it for members who trade).
 */
export async function recomputeRecommendationScore(memberId: string, period: string) {
  const client = db();
  const items = await loadYearRecommendations(memberId, period);
  const later = unwrap(
    await client
      .from('kpi_records')
      .select('period')
      .eq('member_id', memberId)
      .gt('period', `${period}-01`)
      .lte('period', `${period.slice(0, 4)}-12-01`),
  ).map((row) => String(row.period).slice(0, 7));

  const now = new Date().toISOString();
  const { error } = await client
    .from('kpi_records')
    .upsert({ member_id: memberId, period: `${period}-01`, score_recommendations: recommendationScore(items, period).score, updated_at: now })
    .select('member_id');
  if (error) recommendationsError(error);
  for (const month of later) {
    unwrap(
      await client
        .from('kpi_records')
        .update({ score_recommendations: recommendationScore(items, month).score, updated_at: now })
        .eq('member_id', memberId)
        .eq('period', `${month}-01`)
        .select('member_id'),
    );
  }
  for (const month of [period, ...later]) await recomputeOperational(memberId, month);
}

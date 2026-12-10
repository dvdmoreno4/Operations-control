// Server-only helpers for investment recommendations.

import { ApiError, db, unwrap } from './api';
import { recomputeOperational } from './operational';
import { recommendationFromRow, recommendationScore } from './recommendations';

/** Message when migration 015 is not applied yet. */
export function recommendationsError(error: { message: string }): never {
  console.error(error.message);
  throw new ApiError(500, /investment_recommendations|score_recommendations/.test(error.message) ? 'Falta ejecutar la migración 015 en Supabase' : 'Error de base de datos');
}

/** Recomputes the member's recommendations score for a month (YYYY-MM) and writes it to that month's KPI. */
export async function recomputeRecommendationScore(memberId: string, period: string) {
  const client = db();
  const rows = unwrap(await client.from('investment_recommendations').select('*').eq('member_id', memberId).eq('period', `${period}-01`));
  const { score } = recommendationScore(rows.map(recommendationFromRow), period);
  const { error } = await client
    .from('kpi_records')
    .upsert({ member_id: memberId, period: `${period}-01`, score_recommendations: score, updated_at: new Date().toISOString() })
    .select('member_id');
  if (error) recommendationsError(error);
  // For members who trade, recommendations are also part of the operational KPI.
  await recomputeOperational(memberId, period);
}

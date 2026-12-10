// Server-only: the month's operational KPI combines every broker report the member has for it and
// their investment recommendations.

import { db, unwrap } from './api';
import { combineOperational, recommendationFromRow, recommendationScore } from './recommendations';

type Row = Record<string, unknown>;

/**
 * Sets score_operational of a member's month: the average score of their Interactive Brokers and
 * MetaTrader 5 reports of that month (rentabilidad, riesgo, consistencia) at 85%, plus the performance
 * of their investment recommendations with a result (year to date against the 15% annual goal) at 15%. Leaves it
 * untouched when there is neither.
 */
export async function recomputeOperational(memberId: string, month: string) {
  const client = db();
  const period = `${month}-01`;
  const [ib, mt5, recs] = await Promise.all([
    client.from('ib_reports').select('score').eq('member_id', memberId).eq('period', period),
    client.from('mt5_reports').select('score').eq('member_id', memberId).eq('period', period),
    // The recommendations goal is annual: the year to date counts.
    client.from('investment_recommendations').select('*').eq('member_id', memberId).gte('period', `${month.slice(0, 4)}-01-01`).lte('period', period),
  ]);
  // mt5_reports (migration 010) or investment_recommendations (migration 015) may not exist yet.
  const scores = [...(unwrap(ib) as Row[]), ...((mt5.error ? [] : mt5.data) as Row[])]
    .map((r) => (r.score === null || r.score === undefined ? null : Number(r.score)))
    .filter((s): s is number => s !== null);
  const recommendations = recs.error ? [] : ((recs.data ?? []) as Row[]).map(recommendationFromRow);
  const recommendationPart = recommendationScore(recommendations, month);
  const score = combineOperational(scores, recommendationPart.yearWithResult > 0 ? recommendationPart.score : null);
  if (score === null) return;
  unwrap(
    await client
      .from('kpi_records')
      .upsert({ member_id: memberId, period, score_operational: score, updated_at: new Date().toISOString() })
      .select('member_id'),
  );
}

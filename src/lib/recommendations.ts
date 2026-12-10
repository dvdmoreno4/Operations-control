// Investment recommendations of members "sin operación" and their monthly score. Shared by API and UI.

import { RECOMMENDATION_ANNUAL_GOAL_PCT } from './goals';

export type InvestmentRecommendation = {
  id: string;
  memberId: string;
  /** Month of the recommendation, YYYY-MM. */
  period: string;
  asset: string;
  description: string;
  /** Return of the recommendation in %, null while there is no result yet. */
  returnPct: number | null;
  createdAt: string;
};

/** Monthly return goal of a recommendation, in %: the 15% annual recommendations goal over 12 months. */
export const MONTHLY_RECOMMENDATION_GOAL_PCT = Math.round((RECOMMENDATION_ANNUAL_GOAL_PCT / 12) * 100) / 100;

const round1 = (v: number) => Math.round(v * 10) / 10;

/**
 * Score (0-100) of a month: average return of the recommendations with a result, over the monthly
 * goal (the same scale as the Interactive Brokers and MT5 returns). Without results the score is 0.
 */
export function recommendationScore(
  items: Pick<InvestmentRecommendation, 'period' | 'returnPct'>[],
  period: string,
  goalPct = MONTHLY_RECOMMENDATION_GOAL_PCT,
): { score: number; averageReturn: number | null; withResult: number; total: number } {
  const month = items.filter((r) => r.period === period);
  const results = month.map((r) => r.returnPct).filter((v): v is number => v !== null);
  const averageReturn = results.length ? round1(results.reduce((a, b) => a + b, 0) / results.length) : null;
  const score = averageReturn === null ? 0 : Math.max(0, Math.min(100, round1((averageReturn / goalPct) * 100)));
  return { score, averageReturn, withResult: results.length, total: month.length };
}

export function recommendationFromRow(row: Record<string, unknown>): InvestmentRecommendation {
  return {
    id: String(row.id),
    memberId: String(row.member_id),
    period: String(row.period).slice(0, 7),
    asset: String(row.asset ?? ''),
    description: String(row.description ?? ''),
    returnPct: row.return_pct === null || row.return_pct === undefined ? null : Number(row.return_pct),
    createdAt: String(row.created_at),
  };
}

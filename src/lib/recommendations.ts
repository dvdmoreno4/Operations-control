// Investment recommendations of members "sin operación" and their monthly score. Shared by API and UI.

import { ANNUAL_RETURN_GOAL_PCT, RECOMMENDATION_ANNUAL_GOAL_PCT } from './goals';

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

/**
 * Monthly goal of the recommendations of members who trade: they count as the "rendimiento por
 * recomendaciones" part of their operational score, measured against the 25% annual IB goal.
 */
export const OPERATIVE_MONTHLY_RECOMMENDATION_GOAL_PCT = Math.round((ANNUAL_RETURN_GOAL_PCT / 12) * 100) / 100;

/** Share of the operational KPI of members who trade that comes from their recommendations. */
export const OPERATIVE_RECOMMENDATIONS_WEIGHT = 0.15;

const round1 = (v: number) => Math.round(v * 10) / 10;

/**
 * Operational KPI of a month for a member who trades: the average of their broker reports (each scored
 * on rentabilidad, riesgo and consistencia) at 85%, plus the recommendations performance at 15%.
 * Whatever is missing is left out and the rest reweighted; null when there is nothing.
 */
export function combineOperational(reportScores: number[], recommendations: number | null): number | null {
  const parts: { score: number; weight: number }[] = [];
  if (reportScores.length) parts.push({ score: reportScores.reduce((a, b) => a + b, 0) / reportScores.length, weight: 1 - OPERATIVE_RECOMMENDATIONS_WEIGHT });
  if (recommendations !== null) parts.push({ score: recommendations, weight: OPERATIVE_RECOMMENDATIONS_WEIGHT });
  if (!parts.length) return null;
  const weight = parts.reduce((sum, p) => sum + p.weight, 0);
  return round1(parts.reduce((sum, p) => sum + p.score * p.weight, 0) / weight);
}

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

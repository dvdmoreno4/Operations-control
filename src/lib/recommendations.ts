// Investment recommendations and their score. Shared by API and UI.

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

/** Share of the operational KPI of members who trade that comes from their recommendations. */
export const OPERATIVE_RECOMMENDATIONS_WEIGHT = 0.15;

const round1 = (v: number) => Math.round(v * 10) / 10;
const round2 = (v: number) => Math.round(v * 100) / 100;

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

/** Average return of the recommendations of a month that have a result, or null when none has. */
function monthAverage(items: Pick<InvestmentRecommendation, 'period' | 'returnPct'>[], month: string): number | null {
  const results = items.filter((r) => r.period === month).map((r) => r.returnPct).filter((v): v is number => v !== null);
  return results.length ? results.reduce((a, b) => a + b, 0) / results.length : null;
}

export type RecommendationScore = {
  /** 0-100: return of the year to date over the share of the annual goal due by this month. */
  score: number;
  /** Average return of this month's recommendations with a result, or null. */
  averageReturn: number | null;
  /** Year to date: sum of the monthly average returns from January to this month, or null without results. */
  ytdReturn: number | null;
  /** Share of the annual goal due by this month (15% x months / 12). */
  dueGoalPct: number;
  /** Recommendations of this month with a result, and in total. */
  withResult: number;
  total: number;
  /** Recommendations of the year to date with a result (0 = the part does not count yet). */
  yearWithResult: number;
};

/**
 * Score of the recommendations for a month. The goal is annual (15%), so it is measured like the
 * broker returns: the year-to-date return (each month's average return, added up from January) over
 * the share of the goal due by that month: 1.25% in January, 7.5% in June, 15% in December. On or above
 * pace gives 100. Without any result in the year the score is 0.
 */
export function recommendationScore(
  items: Pick<InvestmentRecommendation, 'period' | 'returnPct'>[],
  period: string,
  annualGoalPct = RECOMMENDATION_ANNUAL_GOAL_PCT,
): RecommendationScore {
  const [year, monthNumber] = period.split('-').map(Number);
  const months = Array.from({ length: monthNumber }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
  const averages = months.map((m) => monthAverage(items, m));
  const present = averages.filter((v): v is number => v !== null);
  const ytdReturn = present.length ? round2(present.reduce((a, b) => a + b, 0)) : null;
  const dueGoalPct = round2((annualGoalPct * monthNumber) / 12);
  const score = ytdReturn === null ? 0 : Math.max(0, Math.min(100, round1((ytdReturn / dueGoalPct) * 100)));
  const month = items.filter((r) => r.period === period);
  const average = averages.at(-1) ?? null;
  return {
    score,
    averageReturn: average === null ? null : round2(average),
    ytdReturn,
    dueGoalPct,
    withResult: month.filter((r) => r.returnPct !== null).length,
    total: month.length,
    yearWithResult: items.filter((r) => months.includes(r.period) && r.returnPct !== null).length,
  };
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

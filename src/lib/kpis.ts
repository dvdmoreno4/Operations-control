// KPI types and scoring shared by API routes and the UI. No server-only imports here.

import { ACTIVITY_INFO } from './activities';
import { findStation, type DepartmentKey } from './floorplan';

export type Member = {
  id: string;
  stationId: string;
  name: string;
  role: string;
  /** Department the member belongs to; null means the department of their station. */
  departmentKey: DepartmentKey | null;
  /** "Sin operación": the member does not trade and is scored with the sin-operación KPIs. */
  withoutOperation?: boolean;
  /** Requests not started yet: red badge on the plan. */
  pendingRequests: number;
  /** Requests in progress: amber badge on the plan when nothing is pending. Optional for older clients. */
  inProgressRequests?: number;
  /** Total score of the member's most recent KPI period, or null without records. */
  latestScore: number | null;
  latestPeriod: string | null;
};

/** Department used for the member's KPIs: their own, or their station's. */
/** Colors of the request badge, matching the Pendiente and En proceso status chips. */
export const REQUEST_BADGE_COLORS = { pendiente: '#dc2626', en_proceso: '#f59e0b' } as const;

/**
 * Badge of a member's open requests: red with the pending count while any is pending, else amber
 * with the in-progress count, else none.
 */
export function requestBadge(member: Pick<Member, 'pendingRequests' | 'inProgressRequests'> | undefined) {
  const pending = member?.pendingRequests ?? 0;
  const inProgress = member?.inProgressRequests ?? 0;
  if (pending > 0) return { status: 'pendiente' as const, count: pending, color: REQUEST_BADGE_COLORS.pendiente };
  if (inProgress > 0) return { status: 'en_proceso' as const, count: inProgress, color: REQUEST_BADGE_COLORS.en_proceso };
  return null;
}

export const memberDepartment = (member: Pick<Member, 'departmentKey' | 'stationId'>): DepartmentKey | null =>
  member.departmentKey ?? findStation(member.stationId)?.department ?? null;

export type KpiValues = {
  operationsCount: number;
  volume: number;
  pnl: number;
  pnlPct: number;
  goal: number;
  achieved: number;
  errors: number;
  incidents: number;
  scoreOperational: number;
  scoreProjects: number;
  scoreScreenTime: number;
  /**
   * Extraordinary activities adjustment of the month, added to the central KPI: + bonus for done
   * activities, - penalty for conversatorios not done (-10 to +10).
   */
  scoreExtra: number;
  notes: string;
};

/**
 * period is the month as YYYY-MM. screenHours: hours registered for the month, when any.
 * scoreCollab: bonus for collaborating on other members' projects, added to the central KPI;
 * computed from the projects, never typed in the KPI form.
 * scoreDiscretionary: the administrator's semester evaluation (0-100, null = not evaluated). Monthly
 * records never carry it; only semester aggregates (aggregateByMember) do.
 */
export type KpiRecord = KpiValues & {
  period: string;
  screenHours?: number | null;
  scoreCollab?: number;
  scoreDiscretionary?: number | null;
  /** Colaboraciones comerciales done in the month (KPI of Operadores externos sin operación). */
  commercialDone?: number;
  /** Investment recommendations score of the month (0-100). */
  scoreRecommendations?: number;
  /** KPI profile of the member; set by the client from the member, 'operativo' when missing. */
  profile?: KpiProfile;
};

/** Administrator's discretionary evaluation of one member for one semester (YYYY-H1 | YYYY-H2). */
export type DiscretionaryEvaluation = { memberId: string; semester: string; score: number; note: string };

export const evaluationFromRow = (row: Record<string, unknown>): DiscretionaryEvaluation => ({
  memberId: String(row.member_id),
  semester: String(row.semester),
  score: Number(row.score),
  note: String(row.note ?? ''),
});

/** Measured segments of the central KPI (Operaciones) and their weights, which add up to 1. */
export const SCORE_SEGMENTS = [
  { key: 'scoreOperational', label: 'Resultados operativos', weight: 0.5, color: '#283d8c' },
  { key: 'scoreProjects', label: 'Proyectos', weight: 0.45, color: '#14b8a6' },
  { key: 'scoreScreenTime', label: 'Tiempo en pantalla', weight: 0.05, color: '#eab308' },
] as const satisfies readonly { key: keyof KpiValues; label: string; weight: number; color: string }[];

/** Every component a KPI profile can weigh. */
export type ScoreSegmentKey = 'scoreOperational' | 'scoreProjects' | 'scoreScreenTime' | 'scoreCommercial' | 'scoreRecommendations';

export const SEGMENT_INFO: Record<ScoreSegmentKey, { label: string; color: string }> = {
  scoreOperational: { label: 'Resultados operativos', color: '#283d8c' },
  scoreProjects: { label: 'Proyectos', color: '#14b8a6' },
  scoreScreenTime: { label: 'Tiempo en pantalla', color: '#eab308' },
  scoreCommercial: { label: 'Colaboración comercial', color: '#db2777' },
  scoreRecommendations: { label: 'Recomendaciones de inversión', color: '#0891b2' },
};

/**
 * KPI profiles. Members who trade use 'operativo'. Members "sin operación" keep their department but
 * are scored on other components: Operadores externos sin operación on colaboración comercial (which
 * stops being an extraordinary activity for them), the rest mainly on projects. Weights add up to 1.
 */
export type KpiProfile = 'operativo' | 'externos_sin_operacion' | 'sin_operacion';

export const KPI_PROFILES: Record<KpiProfile, { label: string; segments: { key: ScoreSegmentKey; weight: number }[]; commercialIsKpi: boolean }> = {
  operativo: {
    label: 'Operativo',
    segments: SCORE_SEGMENTS.map(({ key, weight }) => ({ key, weight })),
    commercialIsKpi: false,
  },
  externos_sin_operacion: {
    label: 'Operadores externos sin operación',
    segments: [
      { key: 'scoreCommercial', weight: 0.45 },
      { key: 'scoreProjects', weight: 0.35 },
      { key: 'scoreRecommendations', weight: 0.15 },
      { key: 'scoreScreenTime', weight: 0.05 },
    ],
    commercialIsKpi: true,
  },
  sin_operacion: {
    label: 'Sin operación',
    segments: [
      { key: 'scoreProjects', weight: 0.6 },
      { key: 'scoreRecommendations', weight: 0.35 },
      { key: 'scoreScreenTime', weight: 0.05 },
    ],
    commercialIsKpi: false,
  },
};

/** KPI profile of a member: 'operativo' unless flagged sin operación. */
export function memberProfile(member: Pick<Member, 'departmentKey' | 'stationId' | 'withoutOperation'> | undefined): KpiProfile {
  if (!member?.withoutOperation) return 'operativo';
  return memberDepartment(member) === 'operadores_externos' ? 'externos_sin_operacion' : 'sin_operacion';
}

/** Colaboraciones comerciales a month for a commercial score of 100 (each one adds 10). */
export const COMMERCIAL_GOAL = 10;
export const commercialScore = (done: number) => Math.max(0, Math.min(100, round1((done / COMMERCIAL_GOAL) * 100)));

/** The administrator's semester evaluation, averaged with the computed KPI into the general KPI. */
export const DISCRETIONARY_SEGMENT = { label: 'Evaluación del administrador', color: '#64748b' } as const;

type ScoreInput = Pick<KpiValues, (typeof SCORE_SEGMENTS)[number]['key']> & {
  scoreExtra?: number;
  scoreCollab?: number;
  scoreDiscretionary?: number | null;
  commercialDone?: number;
  scoreRecommendations?: number;
  profile?: KpiProfile;
};

function round1(value: number) {
  return Math.round(value * 10) / 10;
}
const clamp100 = (value: number) => Math.max(0, Math.min(100, round1(value)));

/** Value (0-100) of one component for these values. */
export function segmentValue(values: ScoreInput, key: ScoreSegmentKey): number {
  if (key === 'scoreCommercial') return commercialScore(values.commercialDone ?? 0);
  if (key === 'scoreRecommendations') return values.scoreRecommendations ?? 0;
  return values[key] ?? 0;
}

/** Profile segments of these values (with weights). */
export const segmentsOf = (values: { profile?: KpiProfile }) => KPI_PROFILES[values.profile ?? 'operativo'].segments;

/** Central KPI: weighted sum of the profile's components (operativo: operativa 50%, proyectos 45%, pantalla 5%), 0-100. */
export function centralScore(values: ScoreInput): number {
  return round1(segmentsOf(values).reduce((sum, segment) => sum + segmentValue(values, segment.key) * segment.weight, 0));
}

/**
 * Activities adjustment that applies to these values: for profiles where colaboración comercial is a
 * KPI, its activity bonus is taken out of the stored adjustment.
 */
export function extraOf(values: ScoreInput): number {
  const extra = values.scoreExtra ?? 0;
  if (!KPI_PROFILES[values.profile ?? 'operativo'].commercialIsKpi) return extra;
  const { bonus, maxBonus } = ACTIVITY_INFO.colaboracion_comercial;
  return round1(extra - Math.min(maxBonus, (values.commercialDone ?? 0) * bonus));
}

/** Computed KPI: central KPI plus the activities adjustment and the collaboration bonus, within 0-100. */
export function computedScore(values: ScoreInput): number {
  return clamp100(centralScore(values) + extraOf(values) + (values.scoreCollab ?? 0));
}

/**
 * General KPI: the computed KPI, averaged with the administrator's evaluation when there is one
 * ((computed + evaluation) / 2). Only semester aggregates carry an evaluation; months never do.
 */
export function totalScore(values: ScoreInput): number {
  const computed = computedScore(values);
  const evaluation = values.scoreDiscretionary;
  return evaluation === null || evaluation === undefined ? computed : clamp100((computed + evaluation) / 2);
}

/**
 * Share of each component in the general KPI. Without an administrator evaluation each measured
 * component weighs its segment weight; with one, the computed KPI is half of the general KPI, so each
 * component weighs half its weight and the evaluation 1/2. Bonuses are points on top, not shares.
 */
export function kpiShares(evaluated: boolean, profile: KpiProfile = 'operativo'): Partial<Record<ScoreSegmentKey, number>> & { evaluation: number } {
  const factor = evaluated ? 1 / 2 : 1;
  const shares = Object.fromEntries(KPI_PROFILES[profile].segments.map((s) => [s.key, s.weight * factor]));
  return { ...shares, evaluation: evaluated ? 1 / 2 : 0 };
}

/** Weight of a component in a profile's monthly KPI (0 when the profile does not use it). */
export const segmentWeightOf = (key: ScoreSegmentKey, profile: KpiProfile = 'operativo') =>
  KPI_PROFILES[profile].segments.find((s) => s.key === key)?.weight ?? 0;

/** 0.225 -> "22,5 %". */
export const sharePercent = (share: number) => `${(Math.round(share * 1000) / 10).toLocaleString('es')} %`;

/** Achieved over goal, in percent. Null when there is no goal. */
export const compliance = ({ goal, achieved }: Pick<KpiValues, 'goal' | 'achieved'>) =>
  goal > 0 ? Math.round((achieved / goal) * 1000) / 10 : null;

export const EMPTY_KPIS: KpiValues = {
  operationsCount: 0,
  volume: 0,
  pnl: 0,
  pnlPct: 0,
  goal: 0,
  achieved: 0,
  errors: 0,
  incidents: 0,
  scoreOperational: 0,
  scoreProjects: 0,
  scoreScreenTime: 0,
  scoreExtra: 0,
  notes: '',
};

type Row = Record<string, unknown>;

/** Maps a kpi_records row to the API shape. Postgres numeric arrives as string. */
export function recordFromRow(row: Row): KpiRecord {
  const n = (key: string) => Number(row[key] ?? 0);
  return {
    period: String(row.period).slice(0, 7),
    operationsCount: n('operations_count'),
    volume: n('volume'),
    pnl: n('pnl'),
    pnlPct: n('pnl_pct'),
    goal: n('goal'),
    achieved: n('achieved'),
    errors: n('errors'),
    incidents: n('incidents'),
    scoreOperational: n('score_operational'),
    scoreProjects: n('score_projects'),
    scoreScreenTime: n('score_screen_time'),
    scoreExtra: n('score_extra'),
    scoreCollab: n('score_collab'),
    commercialDone: n('commercial_done'),
    scoreRecommendations: n('score_recommendations'),
    screenHours: row.screen_hours === null || row.screen_hours === undefined ? null : Number(row.screen_hours),
    notes: String(row.notes ?? ''),
  };
}

export function rowFromValues(values: KpiValues): Row {
  return {
    operations_count: values.operationsCount,
    volume: values.volume,
    pnl: values.pnl,
    pnl_pct: values.pnlPct,
    goal: values.goal,
    achieved: values.achieved,
    errors: values.errors,
    incidents: values.incidents,
    score_operational: values.scoreOperational,
    score_projects: values.scoreProjects,
    score_screen_time: values.scoreScreenTime,
    score_extra: values.scoreExtra,
    notes: values.notes,
  };
}

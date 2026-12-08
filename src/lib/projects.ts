// Project types, progress rules and the project score. Shared by API routes and the UI.

import { PROJECTS_PER_QUARTER_GOAL } from './goals';
import { methodologyProgress, type Methodology } from './methodology';
import { monthsOf, semesterOf } from './semester';

export const PROJECT_STATUSES = ['propuesta', 'aceptado', 'produccion', 'culminado'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const STATUS_INFO: Record<ProjectStatus, { label: string; progress: number | null; color: string }> = {
  propuesta: { label: 'Propuesta', progress: null, color: '#94a3b8' },
  aceptado: { label: 'Aceptado', progress: 50, color: '#283d8c' },
  produccion: { label: 'En producción', progress: 75, color: '#14b8a6' },
  culminado: { label: 'Culminado', progress: 100, color: '#22c55e' },
};

/** Highest progress a member can set by hand; 50 is reserved for the "aceptado" milestone. */
export const MAX_MANUAL_PROGRESS = 49;

/** Share of a project's progress a collaborator earns in the collaboration bonus (relative to its owner). */
export const COLLABORATOR_SHARE = 0.5;

/** Bonus on top of the central KPI for each collaborated project at 100% progress (pro rata below). */
export const COLLAB_BONUS_PER_PROJECT = 5;
/** Most collaboration bonus a month. */
export const MAX_COLLAB_BONUS = 10;

export type ProjectEvent = { status: ProjectStatus; progress: number; at: string };
export type ProjectFile = { id: string; name: string; size: number; uploadedAt: string };

export type ProjectPerson = { memberId: string; name: string };

export type Project = {
  id: string;
  /** Owner of the project. */
  memberId: string;
  ownerName: string;
  /** Members who collaborate on it besides the owner. */
  collaborators: ProjectPerson[];
  name: string;
  description: string;
  status: ProjectStatus;
  manualProgress: number;
  /** Research methodology: approach and stages; its completed stages drive the progress. */
  methodology: Methodology;
  createdAt: string;
  files: ProjectFile[];
  /** Oldest first. */
  events: ProjectEvent[];
};

export const isProjectStatus = (value: unknown): value is ProjectStatus =>
  typeof value === 'string' && (PROJECT_STATUSES as readonly string[]).includes(value);

/** Progress of a project (0-100): from its research methodology stages and milestones. */
export const progressOf = (status: ProjectStatus, manualProgress: number, methodology?: Methodology | null) =>
  methodologyProgress(status, methodology, manualProgress);

export type ProjectScore = {
  /** 0-100: progress toward the quarter goal (PROJECTS_PER_QUARTER_GOAL completed project). */
  score: number;
  /** Quarter of the score, e.g. "2026-Q4". */
  quarter: string;
  /** Semester of the score, e.g. "2026-H2". */
  semester: string;
  /** Sum of share x progress of the projects counted, in "project %" (100 = one full project). */
  points: number;
  /** Projects completed in the quarter, weighted by share. */
  completedInQuarter: number;
  /** Projects completed in the semester, weighted by share. */
  completedInSemester: number;
  /** Projects completed in the calendar year, weighted by share. */
  completedInYear: number;
  counted: { project: string; progress: number; share: number }[];
};

/** Share of a project's points that `memberId` earns: 1 as owner, COLLABORATOR_SHARE as collaborator, else 0. */
export function shareOf(project: Pick<Project, 'memberId' | 'collaborators'>, memberId: string): number {
  if (project.memberId === memberId) return 1;
  return project.collaborators.some((c) => c.memberId === memberId) ? COLLABORATOR_SHARE : 0;
}

const round1 = (v: number) => Math.round(v * 10) / 10;

const monthStart = (period: string) => {
  const [year, month] = period.split('-').map(Number);
  return Date.UTC(year, month - 1, 1);
};
const monthEnd = (period: string) => {
  const [year, month] = period.split('-').map(Number);
  return Date.UTC(year, month, 1);
};

/** When the project first reached "culminado", or null. */
const completedAt = (events: ProjectEvent[]) => {
  const event = events.find((e) => e.status === 'culminado');
  return event ? Date.parse(event.at) : null;
};

/** "2026-11" -> "2026-Q4". */
export const quarterOf = (period: string) => `${period.slice(0, 4)}-Q${Math.ceil(Number(period.slice(5, 7)) / 3)}`;

/** "2026-Q4" -> "Oct - Dic 2026". */
export function quarterLabel(quarter: string): string {
  const [year, q] = quarter.split('-Q');
  return `${['Ene - Mar', 'Abr - Jun', 'Jul - Sep', 'Oct - Dic'][Number(q) - 1]} ${year}`;
}

/**
 * Project score (0-100) as of the end of a month, against the goal of PROJECTS_PER_QUARTER_GOAL
 * completed project a quarter (2 a semester, 4 a year): every project active in that quarter counts
 * its progress at the end of the month (16-49 proposal, 50-74 accepted, 75 production, 100
 * completed), times its share. Projects completed before the quarter began do not count again for
 * the score, but they do in the semester and year totals. 100 = the quarter goal reached.
 */
export function projectScore(projects: (Pick<Project, 'name' | 'events'> & { share?: number })[], period: string): ProjectScore {
  const quarter = quarterOf(period);
  const quarterStart = Date.UTC(Number(period.slice(0, 4)), (Number(quarter.slice(-1)) - 1) * 3, 1);
  const semester = semesterOf(period);
  const semesterStart = monthStart(monthsOf(semester)[0]);
  const end = monthEnd(period);
  const yearStart = Date.UTC(Number(period.slice(0, 4)), 0, 1);

  let points = 0;
  let completedInQuarter = 0;
  let completedInSemester = 0;
  let completedInYear = 0;
  const counted: ProjectScore['counted'] = [];

  for (const project of projects) {
    const share = project.share ?? 1;
    if (share <= 0) continue;
    const history = project.events.filter((e) => Date.parse(e.at) < end);
    const last = history.at(-1);
    if (!last) continue;

    const done = completedAt(history);
    if (done !== null) {
      if (done >= yearStart) completedInYear += share;
      if (done >= semesterStart) completedInSemester += share;
      if (done >= quarterStart) completedInQuarter += share;
      else continue;
    }
    points += last.progress * share;
    counted.push({ project: project.name, progress: last.progress, share });
  }

  return {
    score: Math.min(100, round1(points / PROJECTS_PER_QUARTER_GOAL)),
    quarter,
    semester,
    points: round1(points),
    completedInQuarter: round1(completedInQuarter),
    completedInSemester: round1(completedInSemester),
    completedInYear: round1(completedInYear),
    counted,
  };
}

/**
 * Member's scores from projects for a month: the project score counts only the projects they own
 * (goal: one completed a quarter); collaborating on other members' projects adds a bonus on top of
 * the central KPI, COLLAB_BONUS_PER_PROJECT per project at its progress (50% -> +2.5), capped at
 * MAX_COLLAB_BONUS. Projects completed before the quarter began do not count.
 */
export function memberProjectScores(
  projects: Pick<Project, 'name' | 'events' | 'memberId' | 'collaborators'>[],
  memberId: string,
  period: string,
): { owned: ProjectScore; collabBonus: number; collaborations: ProjectScore['counted'] } {
  const owned = projectScore(
    projects.filter((p) => p.memberId === memberId),
    period,
  );
  const collab = projectScore(
    projects.filter((p) => p.memberId !== memberId && p.collaborators.some((c) => c.memberId === memberId)),
    period,
  );
  const collabBonus = Math.min(MAX_COLLAB_BONUS, round1((collab.points / 100) * COLLAB_BONUS_PER_PROJECT));
  return { owned, collabBonus, collaborations: collab.counted };
}

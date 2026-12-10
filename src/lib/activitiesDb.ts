// Server-only helpers for extraordinary activities.

import { db, unwrap } from './api';
import { activityBonus, type MemberActivity } from './activities';

type Row = Record<string, unknown>;

export function activityFromRow(row: Row): MemberActivity {
  return {
    id: String(row.id),
    memberId: String(row.member_id),
    period: String(row.period).slice(0, 7),
    kind: row.kind as MemberActivity['kind'],
    description: String(row.description ?? ''),
    done: row.done === null || row.done === undefined ? null : Boolean(row.done),
    doneAt: row.done_at ? String(row.done_at) : null,
    createdAt: String(row.created_at),
  };
}

/**
 * Recomputes the member's activities bonus for a month (YYYY-MM) and writes it to that month's KPI,
 * with the number of colaboraciones comerciales done (a KPI for Operadores externos sin operación).
 */
export async function recomputeActivityScore(memberId: string, period: string) {
  const client = db();
  const rows = unwrap(await client.from('member_activities').select('period, kind, done').eq('member_id', memberId).eq('period', `${period}-01`)) as Row[];
  const activities = rows.map(activityFromRow);
  const { net } = activityBonus(activities, period);
  const commercialDone = activities.filter((a) => a.kind === 'colaboracion_comercial' && a.done === true).length;
  const row = { member_id: memberId, period: `${period}-01`, score_extra: net, updated_at: new Date().toISOString() };
  const { error } = await client.from('kpi_records').upsert({ ...row, commercial_done: commercialDone }).select('member_id');
  // Migration 015 pending: keep the bonus, skip the count.
  if (error && /commercial_done/.test(error.message)) unwrap(await client.from('kpi_records').upsert(row).select('member_id'));
  else if (error) unwrap({ data: null, error });
}

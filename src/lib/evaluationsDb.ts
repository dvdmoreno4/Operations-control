// Administrator's semester evaluations (server only).

import { db } from './api';
import { evaluationFromRow, type DiscretionaryEvaluation } from './kpis';

/**
 * Evaluations filtered by member and/or semester. Returns [] while migration 014 is pending, so the
 * KPIs keep working without the discretionary component.
 */
export async function loadEvaluations(filter: { memberId?: string; semester?: string }): Promise<DiscretionaryEvaluation[]> {
  let query = db().from('discretionary_evaluations').select('*');
  if (filter.memberId) query = query.eq('member_id', filter.memberId);
  if (filter.semester) query = query.eq('semester', filter.semester);
  const { data, error } = await query;
  if (error) {
    console.error(error.message);
    return [];
  }
  return (data ?? []).map(evaluationFromRow);
}

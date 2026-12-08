import { ApiError, db, jsonBody, parseNumber, parsePeriod, parseText, parseUuid, requireAdmin, route, unwrap } from '@/src/lib/api';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

const NOT_FOUND = 'Miembro no encontrado';

/**
 * Administrator's discretionary KPI of a member's month: a 0-100 score and a note. score null
 * removes the evaluation (the central KPI then averages the other components). Admins only.
 */
export const PUT = route<Context>(async (req, { params }) => {
  requireAdmin(req);
  const memberId = parseUuid((await params).id, NOT_FOUND);
  const body = await jsonBody(req);
  const period = parsePeriod(body.period);
  const score = body.score === null ? null : parseNumber(body.score, 'La calificación', { min: 0, max: 100 });
  const note = parseText(body.note, 'El comentario', { max: 2000 });

  const client = db();
  if (unwrap(await client.from('members').select('id').eq('id', memberId)).length === 0) throw new ApiError(404, NOT_FOUND);
  const { error } = await client
    .from('kpi_records')
    .upsert({ member_id: memberId, period, score_discretionary: score, discretionary_note: note, updated_at: new Date().toISOString() })
    .select('member_id');
  if (error) {
    console.error(error.message);
    throw new ApiError(500, /score_discretionary|discretionary_note/.test(error.message) ? 'Falta ejecutar la migración 013 en Supabase' : 'Error de base de datos');
  }
  return { ok: true };
});

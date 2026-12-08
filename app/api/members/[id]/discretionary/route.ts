import { ApiError, db, jsonBody, parseNumber, parseText, parseUuid, requireAdmin, route, unwrap } from '@/src/lib/api';
import { isSemester } from '@/src/lib/semester';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

const NOT_FOUND = 'Miembro no encontrado';

/**
 * Administrator's discretionary evaluation of a member for one semester (YYYY-H1 | YYYY-H2): a 0-100
 * score and a note. score null removes it (the semester KPI then averages the other components).
 * Admins only.
 */
export const PUT = route<Context>(async (req, { params }) => {
  requireAdmin(req);
  const memberId = parseUuid((await params).id, NOT_FOUND);
  const body = await jsonBody(req);
  if (typeof body.semester !== 'string' || !isSemester(body.semester)) throw new ApiError(400, 'El semestre no es válido');
  const semester = body.semester;
  const score = body.score === null ? null : parseNumber(body.score, 'La calificación', { min: 0, max: 100 });
  const note = score === null ? '' : parseText(body.note, 'El comentario', { max: 2000 });

  const client = db();
  if (unwrap(await client.from('members').select('id').eq('id', memberId)).length === 0) throw new ApiError(404, NOT_FOUND);
  const table = client.from('discretionary_evaluations');
  const { error } =
    score === null
      ? await table.delete().eq('member_id', memberId).eq('semester', semester)
      : await table
          .upsert({ member_id: memberId, semester, score, note, updated_at: new Date().toISOString() })
          .select('member_id');
  if (error) {
    console.error(error.message);
    throw new ApiError(500, /discretionary_evaluations/.test(error.message) ? 'Falta ejecutar la migración 014 en Supabase' : 'Error de base de datos');
  }
  return { ok: true };
});

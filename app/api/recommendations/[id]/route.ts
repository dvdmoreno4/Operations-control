import { ApiError, db, jsonBody, parseNumber, parseText, parseUuid, route } from '@/src/lib/api';
import { recommendationsError, recomputeRecommendationScore } from '@/src/lib/recommendationsDb';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

const NOT_FOUND = 'Recomendación no encontrada';

/** Updates a recommendation: asset, description and/or its return (null = no result yet). */
export const PATCH = route<Context>(async (req, { params }) => {
  const id = parseUuid((await params).id, NOT_FOUND);
  const body = await jsonBody(req);
  const changes: Record<string, string | number | null> = {};
  if (body.asset !== undefined) changes.asset = parseText(body.asset, 'El activo', { required: true, max: 80 });
  if (body.description !== undefined) changes.description = parseText(body.description, 'La descripción', { max: 2000 });
  if (body.returnPct !== undefined)
    changes.return_pct = body.returnPct === null || body.returnPct === '' ? null : parseNumber(body.returnPct, 'La rentabilidad', { min: -100, max: 1000 });
  if (Object.keys(changes).length === 0) throw new ApiError(400, 'No hay cambios');

  const { data, error } = await db().from('investment_recommendations').update(changes).eq('id', id).select('member_id, period');
  if (error) recommendationsError(error);
  const [row] = data ?? [];
  if (!row) throw new ApiError(404, NOT_FOUND);
  await recomputeRecommendationScore(String(row.member_id), String(row.period).slice(0, 7));
  return { ok: true };
});

export const DELETE = route<Context>(async (_req, { params }) => {
  const id = parseUuid((await params).id, NOT_FOUND);
  const { data, error } = await db().from('investment_recommendations').delete().eq('id', id).select('member_id, period');
  if (error) recommendationsError(error);
  const [row] = data ?? [];
  if (!row) throw new ApiError(404, NOT_FOUND);
  await recomputeRecommendationScore(String(row.member_id), String(row.period).slice(0, 7));
  return { ok: true };
});

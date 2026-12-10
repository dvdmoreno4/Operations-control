import { ApiError, db, jsonBody, parseNumber, parsePeriod, parseText, parseUuid, route, unwrap } from '@/src/lib/api';
import { recommendationFromRow, type InvestmentRecommendation } from '@/src/lib/recommendations';
import { recommendationsError, recomputeRecommendationScore } from '@/src/lib/recommendationsDb';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

const NOT_FOUND = 'Miembro no encontrado';

/** Investment recommendations of a member, newest first. Empty while migration 015 is pending. */
export const GET = route<Context>(async (_req, { params }): Promise<{ recommendations: InvestmentRecommendation[] }> => {
  const memberId = parseUuid((await params).id, NOT_FOUND);
  const { data, error } = await db()
    .from('investment_recommendations')
    .select('*')
    .eq('member_id', memberId)
    .order('period', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) {
    console.error(error.message);
    return { recommendations: [] };
  }
  return { recommendations: (data ?? []).map(recommendationFromRow) };
});

/** Registers a recommendation of a month; its return can be set now or later. */
export const POST = route<Context>(async (req, { params }) => {
  const memberId = parseUuid((await params).id, NOT_FOUND);
  const body = await jsonBody(req);
  const period = parsePeriod(body.period);
  const asset = parseText(body.asset, 'El activo', { required: true, max: 80 });
  const description = parseText(body.description, 'La descripción', { max: 2000 });
  const returnPct =
    body.returnPct === null || body.returnPct === undefined || body.returnPct === ''
      ? null
      : parseNumber(body.returnPct, 'La rentabilidad', { min: -100, max: 1000 });

  const client = db();
  if (unwrap(await client.from('members').select('id').eq('id', memberId)).length === 0) throw new ApiError(404, NOT_FOUND);
  const { data, error } = await client
    .from('investment_recommendations')
    .insert({ member_id: memberId, period, asset, description, return_pct: returnPct })
    .select('id')
    .single();
  if (error) recommendationsError(error);
  await recomputeRecommendationScore(memberId, period.slice(0, 7));
  return { id: data?.id };
});

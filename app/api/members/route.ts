import { db, jsonBody, route, unwrap } from '@/src/lib/api';
import { memberProfile, recordFromRow, totalScore, type Member } from '@/src/lib/kpis';
import { assertSameArea, assertWrite, parseDepartment, parseMemberName, parseMemberRole, parseStationId, parseWithoutOperation } from '@/src/lib/members';

export const dynamic = 'force-dynamic';

export const GET = route(async (): Promise<{ members: Member[] }> => {
  const client = db();
  const [memberRows, kpiRows, requestRows] = await Promise.all([
    // '*' so the sin_operacion column (migration 015) is optional.
    client.from('members').select('*').order('station_id'),
    client
      .from('kpi_records')
      // '*' so a column added by a pending migration never breaks the plan.
      .select('*')
      .order('period', { ascending: false }),
    client.from('member_requests').select('member_id, status').eq('kind', 'solicitud').in('status', ['pendiente', 'en_proceso']),
  ]);

  // Open requests per member, split by status: pending ones turn the plan badge red, in-progress ones amber.
  const pending = new Map<string, number>();
  const inProgress = new Map<string, number>();
  for (const row of unwrap(requestRows)) {
    const counter = row.status === 'en_proceso' ? inProgress : pending;
    counter.set(row.member_id, (counter.get(row.member_id) ?? 0) + 1);
  }

  const members = unwrap(memberRows).map((row) => ({
    id: String(row.id),
    stationId: String(row.station_id),
    name: String(row.name),
    role: String(row.role ?? ''),
    departmentKey: (row.department_key ?? null) as Member['departmentKey'],
    withoutOperation: row.sin_operacion === true,
  }));
  const profileOf = new Map(members.map((m) => [m.id, memberProfile(m)]));

  // Rows are sorted newest first, so the first row seen per member is its latest period.
  const latest = new Map<string, { period: string; score: number }>();
  for (const row of unwrap(kpiRows)) {
    if (latest.has(row.member_id)) continue;
    const record = { ...recordFromRow(row), profile: profileOf.get(row.member_id) };
    latest.set(row.member_id, { period: record.period, score: totalScore(record) });
  }

  return {
    members: members.map((m) => ({
      ...m,
      pendingRequests: pending.get(m.id) ?? 0,
      inProgressRequests: inProgress.get(m.id) ?? 0,
      latestScore: latest.get(m.id)?.score ?? null,
      latestPeriod: latest.get(m.id)?.period ?? null,
    })),
  };
});

export const POST = route(async (req) => {
  const body = await jsonBody(req);
  const member: Record<string, string | boolean | null> & { station_id: string; department_key: Member['departmentKey'] } = {
    station_id: parseStationId(body.stationId),
    name: parseMemberName(body.name),
    role: parseMemberRole(body.role),
    department_key: parseDepartment(body.departmentKey ?? null),
  };
  assertSameArea(member.station_id, member.department_key);
  // Only send sin_operacion when set, so creating members works while migration 015 is pending.
  const withoutOperation = parseWithoutOperation(body.withoutOperation);
  const { data, error } = await db()
    .from('members')
    .insert(withoutOperation ? { ...member, sin_operacion: true } : member)
    .select('id')
    .single();
  assertWrite(error);
  return { id: data?.id };
});

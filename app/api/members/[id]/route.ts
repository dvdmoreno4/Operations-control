import { ApiError, db, jsonBody, parseUuid, route, unwrap } from '@/src/lib/api';
import type { DepartmentKey } from '@/src/lib/floorplan';
import { assertSameArea, assertWrite, parseDepartment, parseMemberName, parseMemberRole, parseStationId, parseWithoutOperation } from '@/src/lib/members';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

const NOT_FOUND = 'Miembro no encontrado';

export const PATCH = route<Context>(async (req, { params }) => {
  const id = parseUuid((await params).id, NOT_FOUND);
  const body = await jsonBody(req);
  const changes: Record<string, string | boolean | null> = {};
  if (body.name !== undefined) changes.name = parseMemberName(body.name);
  if (body.role !== undefined) changes.role = parseMemberRole(body.role);
  if (body.stationId !== undefined) changes.station_id = parseStationId(body.stationId);
  if (body.departmentKey !== undefined) changes.department_key = parseDepartment(body.departmentKey);
  const withoutOperation = parseWithoutOperation(body.withoutOperation);
  if (withoutOperation !== undefined) changes.sin_operacion = withoutOperation;
  if (Object.keys(changes).length === 0) throw new ApiError(400, 'No hay cambios');

  if (changes.station_id !== undefined || changes.department_key !== undefined) {
    const [current] = unwrap(await db().from('members').select('station_id, department_key').eq('id', id));
    if (!current) throw new ApiError(404, NOT_FOUND);
    const stationId = (changes.station_id as string | undefined) ?? String(current.station_id);
    const department = (changes.department_key !== undefined ? changes.department_key : current.department_key) as DepartmentKey | null;
    assertSameArea(stationId, department, changes.station_id !== undefined ? String(current.station_id) : undefined);
  }

  const { data, error } = await db().from('members').update(changes).eq('id', id).select('id');
  assertWrite(error);
  if (!data?.length) throw new ApiError(404, NOT_FOUND);
  return { ok: true };
});

export const DELETE = route<Context>(async (_req, { params }) => {
  const id = parseUuid((await params).id, NOT_FOUND);
  const { data, error } = await db().from('members').delete().eq('id', id).select('id');
  assertWrite(error);
  if (!data?.length) throw new ApiError(404, NOT_FOUND);
  return { ok: true };
});

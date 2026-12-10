import { ApiError, parseText } from './api';
import { DEPARTMENT_KEYS, DEPARTMENTS, findStation, type DepartmentKey } from './floorplan';

/**
 * Keeps the areas apart: a member's department must belong to their station's area, and a member
 * cannot move to a station of another area.
 */
export function assertSameArea(stationId: string, departmentKey: DepartmentKey | null, previousStationId?: string) {
  const area = findStation(stationId)?.area;
  if (previousStationId && findStation(previousStationId)?.area !== area) {
    throw new ApiError(400, 'No se puede mover a un trabajador a un puesto de otra área');
  }
  if (departmentKey && DEPARTMENTS[departmentKey].area !== area) {
    throw new ApiError(400, 'El departamento no pertenece al área de ese puesto');
  }
}

/** A department key, or null for "same as the station". */
export function parseDepartment(value: unknown): DepartmentKey | null {
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || !(DEPARTMENT_KEYS as string[]).includes(value)) throw new ApiError(400, 'El departamento no existe');
  return value as DepartmentKey;
}

export function parseStationId(value: unknown): string {
  if (typeof value !== 'string' || !findStation(value)) throw new ApiError(400, 'La estación no existe en el plano');
  return value;
}

export const parseMemberName = (value: unknown) => parseText(value, 'El nombre', { required: true });
export const parseMemberRole = (value: unknown) => parseText(value, 'El cargo');

/** Turns the unique-station violation into a readable 409; rethrows other errors as a 500. */
/** "Sin operación" flag of a member: true/false, or undefined when not sent. */
export function parseWithoutOperation(value: unknown): boolean | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'boolean') throw new ApiError(400, 'El valor "sin operación" no es válido');
  return value;
}

export function assertWrite(error: { code?: string; message: string } | null) {
  if (!error) return;
  if (error.code === '23505') throw new ApiError(409, 'La estación ya tiene un miembro asignado');
  if (/sin_operacion/.test(error.message)) throw new ApiError(500, 'Falta ejecutar la migración 015 en Supabase');
  console.error(error.message);
  throw new ApiError(500, 'Error de base de datos');
}

// Options of the department selector: every department of the area and, in Operaciones, its
// "sin operación" variant (same department, members who do not trade and have other KPIs).

import { DEPARTMENTS, departmentsOf, type AreaKey, type DepartmentKey } from './floorplan';

const SIN = '|sin';

export type DepartmentChoice = { departmentKey: DepartmentKey; withoutOperation: boolean };

export const encodeDepartment = ({ departmentKey, withoutOperation }: DepartmentChoice) =>
  withoutOperation ? `${departmentKey}${SIN}` : departmentKey;

export function decodeDepartment(value: string): DepartmentChoice {
  const withoutOperation = value.endsWith(SIN);
  return { departmentKey: (withoutOperation ? value.slice(0, -SIN.length) : value) as DepartmentKey, withoutOperation };
}

/** "Operadores externos sin operación" style label. */
export const departmentLabel = ({ departmentKey, withoutOperation }: DepartmentChoice, short = false) =>
  `${short ? DEPARTMENTS[departmentKey].short : DEPARTMENTS[departmentKey].label}${withoutOperation ? ' sin operación' : ''}`;

/** Selector options of an area: each department followed by its "sin operación" variant (Operaciones only). */
export function departmentOptions(area: AreaKey): { value: string; label: string; choice: DepartmentChoice }[] {
  return departmentsOf(area).flatMap((departmentKey) => {
    const variants = area === 'operaciones' ? [false, true] : [false];
    return variants.map((withoutOperation) => {
      const choice = { departmentKey, withoutOperation };
      return { value: encodeDepartment(choice), label: departmentLabel(choice), choice };
    });
  });
}

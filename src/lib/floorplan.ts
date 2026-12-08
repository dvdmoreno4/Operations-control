// Floor plans of the HQ (see Esquema.png), one per area. Coordinates are in the SVG viewBox units
// used by FloorPlan.tsx.

/**
 * Areas of the company, each with its own floor plan and KPIs: Operaciones (trading departments) and
 * Desarrollo de software e IA. KPIs of one area never mix with the other's.
 */
export const AREAS = {
  operaciones: { label: 'Operaciones' },
  desarrollo: { label: 'Desarrollo de software e IA' },
} as const;
export type AreaKey = keyof typeof AREAS;
export const AREA_KEYS = Object.keys(AREAS) as AreaKey[];

export type DepartmentKey =
  | 'ia_cfd'
  | 'operadores_externos'
  | 'nuevo_acciones'
  | 'materias_primas'
  | 'mercados_internacionales'
  | 'gerencia'
  | 'desarrollo_ia';

export const DEPARTMENTS: Record<DepartmentKey, { label: string; short: string; color: string; area: AreaKey }> = {
  ia_cfd: { label: "Departamento IA y CFD's", short: "IA y CFD's", color: '#84cc16', area: 'operaciones' },
  operadores_externos: { label: 'Operadores externos', short: 'Op. externos', color: '#8b5cf6', area: 'operaciones' },
  // Key kept for existing data; the department is now "Acciones y Portafolios".
  nuevo_acciones: { label: 'Departamento de Acciones y Portafolios', short: 'Acciones y Portafolios', color: '#14b8a6', area: 'operaciones' },
  materias_primas: { label: 'Departamento de Materias primas y coberturas', short: 'Materias primas', color: '#f97316', area: 'operaciones' },
  mercados_internacionales: { label: 'Departamento de Mercados Internacionales', short: 'Mercados Int.', color: '#eab308', area: 'operaciones' },
  gerencia: { label: 'Gerencia', short: 'Gerencia', color: '#6b7280', area: 'operaciones' },
  desarrollo_ia: { label: 'Desarrollo de software e IA', short: 'Desarrollo e IA', color: '#06b6d4', area: 'desarrollo' },
};

export const DEPARTMENT_KEYS = Object.keys(DEPARTMENTS) as DepartmentKey[];

/** Desarrollo floor plan grid: rows (y) and columns (x) of its workstations. */
const DEV_ROWS = [58, 118, 178, 238];
const DEV_COLUMNS = [55, 112, 170, 228, 285];

/**
 * One color per Desarrollo row, so each workstation's row is easy to tell apart. Categorical slots
 * validated on the plan's dark surface (#0b1120) with the dataviz validator: all checks pass.
 */
export const DEV_ROW_COLORS = ['#3987e5', '#d95926', '#199e70', '#c98500'];

/** Row (1-4) of a Desarrollo workstation "DEV-n", or null for other stations. */
export function devRowOf(stationId: string): number | null {
  const n = Number(stationId.match(/^DEV-(\d+)$/)?.[1]);
  return n ? Math.ceil(n / DEV_COLUMNS.length) : null;
}

/** Departments of one area, in display order. */
export const departmentsOf = (area: AreaKey) => DEPARTMENT_KEYS.filter((key) => DEPARTMENTS[key].area === area);

export type Zone = {
  id: string;
  department: DepartmentKey;
  points: string;
  label: string;
  labelX: number;
  labelY: number;
  /** Labels drawn outside the zone use the department color instead of white. */
  labelOutside?: boolean;
  labelAnchor?: 'start' | 'middle' | 'end';
  /** Rotation of the label in degrees around its anchor, e.g. -90 for a vertical strip. */
  labelRotate?: number;
  /** Fill opacity when nothing is highlighted (default 0.45); rooms that hold other zones use less. */
  baseOpacity?: number;
  /** Fill color instead of the department's (e.g. one color per Desarrollo row). */
  color?: string;
};

export const ZONES: Zone[] = [
  { id: 'ia', department: 'ia_cfd', points: '0,0 340,0 340,28 0,28', label: "IA y CFD's", labelX: 167.5, labelY: 16 },
  // Left column (IA-7 to IA-10): the label runs vertically beside the computers.
  {
    id: 'externos',
    department: 'operadores_externos',
    points: '0,28 28,28 28,190 0,190',
    label: 'OPERADORES EXTERNOS',
    labelX: 25.5,
    labelY: 110,
    labelRotate: -90,
  },
  {
    // Central rectangular table with its four computers in an aligned 2 x 2 grid (IA-11 included).
    id: 'nuevo',
    department: 'nuevo_acciones',
    points: '112,100 232,100 232,156 112,156',
    label: 'ACCIONES Y PORTAFOLIOS',
    labelX: 172,
    labelY: 130.5,
  },
  {
    id: 'materias',
    department: 'materias_primas',
    points: '304,100 330,100 330,176 304,176',
    label: 'MATERIAS PRIMAS Y COBERTURAS',
    labelX: 338,
    labelY: 80,
    labelOutside: true,
    labelAnchor: 'end',
  },
  {
    id: 'mercados',
    department: 'mercados_internacionales',
    points: '95,228 248,228 248,252 95,252',
    label: 'MERCADOS INTERNACIONALES',
    labelX: 171,
    labelY: 221,
    labelOutside: true,
  },
  { id: 'gerencia', department: 'gerencia', points: '0,196 50,196 63,209 63,268 0,268', label: 'GERENCIA', labelX: 30, labelY: 214 },

  // Desarrollo de software e IA: one room with four rows of linear desks.
  { id: 'dev-room', department: 'desarrollo_ia', points: '0,0 340,0 340,268 0,268', label: 'DESARROLLO DE SOFTWARE E IA', labelX: 170, labelY: 18, baseOpacity: 0.12 },
  // One colored band per row of desks, behind its five workstations; no label on the plan.
  ...DEV_ROWS.map((y, i) => ({
    id: `dev-row-${i + 1}`,
    department: 'desarrollo_ia' as const,
    color: DEV_ROW_COLORS[i],
    points: `25,${y - 13} 315,${y - 13} 315,${y + 15} 25,${y + 15}`,
    label: '',
    labelX: 0,
    labelY: 0,
    baseOpacity: 0.3,
  })),
];

/** Zones of one area's floor plan. */
export const zonesOf = (area: AreaKey) => ZONES.filter((z) => DEPARTMENTS[z.department].area === area);

export type Station = { id: string; department: DepartmentKey; area: AreaKey; x: number; y: number };

const station = (id: string, department: DepartmentKey, x: number, y: number): Station => ({ id, department, area: DEPARTMENTS[department].area, x, y });

export const STATIONS: Station[] = [
  ...[40, 85, 130, 205, 250, 295].map((x, i) => station(`IA-${i + 1}`, 'ia_cfd', x, 14)),
  // Ids kept as IA-7..IA-10 so members already assigned there stay in place.
  ...[56, 92, 128, 164].map((y, i) => station(`IA-${i + 7}`, 'operadores_externos', 14, y)),
  // Id kept as IA-11 so a member already assigned there stays in place.
  station('IA-11', 'nuevo_acciones', 140, 113),
  station('NA-1', 'nuevo_acciones', 204, 113),
  station('NA-2', 'nuevo_acciones', 140, 143),
  station('NA-3', 'nuevo_acciones', 204, 143),
  station('MP-1', 'materias_primas', 317, 138),
  station('MI-1', 'mercados_internacionales', 133, 240),
  station('MI-2', 'mercados_internacionales', 210, 240),
  station('GER-1', 'gerencia', 32, 236),

  // Desarrollo de software e IA: 20 workstations, 4 rows of 5 (DEV-1 to DEV-20).
  ...DEV_ROWS.flatMap((y, row) => DEV_COLUMNS.map((x, col) => station(`DEV-${row * DEV_COLUMNS.length + col + 1}`, 'desarrollo_ia', x, y))),
];

const STATION_BY_ID = new Map(STATIONS.map((s) => [s.id, s]));

export const findStation = (id: string) => STATION_BY_ID.get(id);

/** Workstations of one area. */
export const stationsOf = (area: AreaKey) => STATIONS.filter((s) => s.area === area);

/** Area a station belongs to (operaciones for unknown ids). */
export const areaOfStation = (stationId: string): AreaKey => findStation(stationId)?.area ?? 'operaciones';

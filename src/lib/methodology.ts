// Research methodology a project follows. Its stages drive the project's progress:
// proposal stages up to 49%, accepted-project stages from 50% to 74%. Shared by API and UI.

export const APPROACHES = {
  cuantitativa: {
    label: 'Cuantitativa',
    description: 'Mide variables y analiza datos numéricos o estadísticos para probar hipótesis y establecer patrones.',
  },
  cualitativa: {
    label: 'Cualitativa',
    description: 'Explora fenómenos, significados y experiencias en profundidad mediante palabras, observación, entrevistas o análisis del discurso.',
  },
  mixta: {
    label: 'Mixta',
    description: 'Combina métodos cuantitativos y cualitativos de forma secuencial o complementaria para obtener una comprensión más completa.',
  },
} as const;
export type Approach = keyof typeof APPROACHES;
export const APPROACH_KEYS = Object.keys(APPROACHES) as Approach[];

export type FieldDef = {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'select' | 'multi';
  options?: string[];
  optional?: boolean;
  hint?: string;
};

export type StageDef = {
  key: StageKey;
  /** propuesta: before acceptance (up to 49%); aceptado: after acceptance (50% to 74%). */
  phase: 'propuesta' | 'aceptado';
  label: string;
  description: string;
  fields: FieldDef[];
};

export const STAGE_KEYS = ['idea', 'marco', 'diseno', 'muestra', 'analisis'] as const;
export type StageKey = (typeof STAGE_KEYS)[number];

export const STAGES: StageDef[] = [
  {
    key: 'idea',
    phase: 'propuesta',
    label: 'Idea y planteamiento del problema',
    description: 'Definir el tema, los objetivos (general y específicos), las preguntas de investigación y la justificación.',
    fields: [
      { key: 'tema', label: 'Tema', type: 'text' },
      { key: 'objetivoGeneral', label: 'Objetivo general', type: 'textarea' },
      { key: 'objetivosEspecificos', label: 'Objetivos específicos', type: 'textarea', hint: 'Uno por línea' },
      { key: 'preguntas', label: 'Preguntas de investigación', type: 'textarea', hint: 'Una por línea' },
      { key: 'justificacion', label: 'Justificación', type: 'textarea' },
    ],
  },
  {
    key: 'marco',
    phase: 'propuesta',
    label: 'Marco teórico',
    description: 'Revisar antecedentes, conceptos y teorías existentes que fundamentan el estudio.',
    fields: [
      { key: 'antecedentes', label: 'Antecedentes', type: 'textarea' },
      { key: 'conceptos', label: 'Conceptos clave', type: 'textarea' },
      { key: 'teorias', label: 'Teorías', type: 'textarea' },
    ],
  },
  {
    key: 'diseno',
    phase: 'propuesta',
    label: 'Diseño e hipótesis',
    description: 'Determinar el alcance o tipo de estudio, formular hipótesis (cuando aplica) y elegir el diseño.',
    fields: [
      { key: 'alcance', label: 'Alcance o tipo de estudio', type: 'select', options: ['Exploratorio', 'Descriptivo', 'Correlacional', 'Explicativo'] },
      { key: 'hipotesis', label: 'Hipótesis', type: 'textarea', optional: true, hint: 'Cuando aplica' },
      {
        key: 'diseno',
        label: 'Diseño',
        type: 'select',
        options: ['Experimental', 'Cuasiexperimental', 'No experimental transversal', 'No experimental longitudinal', 'Descriptivo', 'Estudio de caso', 'Otro'],
      },
    ],
  },
  {
    key: 'muestra',
    phase: 'aceptado',
    label: 'Muestra y recolección de datos',
    description: 'Definir la población o muestra y aplicar instrumentos como encuestas, entrevistas, experimentos o revisión documental.',
    fields: [
      { key: 'poblacion', label: 'Población', type: 'textarea' },
      { key: 'tipoMuestra', label: 'Tipo de muestra', type: 'select', options: ['Probabilística', 'No probabilística'] },
      { key: 'tamano', label: 'Tamaño de la muestra', type: 'text' },
      {
        key: 'instrumentos',
        label: 'Instrumentos',
        type: 'multi',
        options: ['Encuestas', 'Entrevistas', 'Experimentos', 'Revisión documental', 'Observación', 'Grupos focales', 'Datos de mercado'],
      },
      { key: 'procedimiento', label: 'Procedimiento de recolección', type: 'textarea' },
    ],
  },
  {
    key: 'analisis',
    phase: 'aceptado',
    label: 'Análisis, resultados y conclusiones',
    description: 'Procesar los datos (estadísticos o cualitativos), contrastarlos con la teoría y redactar hallazgos y limitaciones.',
    fields: [
      { key: 'analisis', label: 'Análisis de datos', type: 'textarea' },
      { key: 'resultados', label: 'Resultados y hallazgos', type: 'textarea' },
      { key: 'conclusiones', label: 'Conclusiones', type: 'textarea' },
      { key: 'limitaciones', label: 'Limitaciones', type: 'textarea' },
    ],
  },
];

export type StageValue = { values: Record<string, string | string[]>; done: boolean };
export type Methodology = { approach: Approach | null; stages: Partial<Record<StageKey, StageValue>> };

export const EMPTY_METHODOLOGY: Methodology = { approach: null, stages: {} };

/** Progress after each proposal stage completed (0, 1, 2, 3 stages). */
export const PROPOSAL_PROGRESS = [0, 16, 33, 49];
/** Progress after each accepted-project stage completed, on top of the 50% milestone. */
export const ACCEPTED_PROGRESS = [50, 62, 74];

const filled = (v: string | string[] | undefined) => (Array.isArray(v) ? v.length > 0 : typeof v === 'string' && v.trim() !== '');

/** Required fields of a stage still empty (and the approach, for the first stage). */
export function missingFields(stage: StageDef, value: StageValue | undefined, approach: Approach | null): string[] {
  const missing = stage.fields.filter((f) => !f.optional && !filled(value?.values[f.key])).map((f) => f.label);
  if (stage.key === 'idea' && !approach) missing.unshift('Enfoque de la investigación');
  return missing;
}

const doneCount = (m: Methodology, phase: StageDef['phase']) => STAGES.filter((s) => s.phase === phase && m.stages[s.key]?.done).length;

/** Whether the methodology has started (any stage or the approach), i.e. it drives the progress. */
export const usesMethodology = (m: Methodology | null | undefined) => !!m && (m.approach !== null || Object.keys(m.stages).length > 0);

/**
 * Progress of a project from its status and methodology: proposal 0-49 by proposal stages done,
 * accepted 50-74 by accepted stages done, production 75, completed 100. Projects that never used
 * the methodology keep their old manual proposal progress.
 */
export function methodologyProgress(status: 'propuesta' | 'aceptado' | 'produccion' | 'culminado', m: Methodology | null | undefined, manualProgress = 0): number {
  if (status === 'culminado') return 100;
  if (status === 'produccion') return 75;
  const methodology = m ?? EMPTY_METHODOLOGY;
  if (status === 'aceptado') return ACCEPTED_PROGRESS[doneCount(methodology, 'aceptado')];
  return usesMethodology(methodology) ? PROPOSAL_PROGRESS[doneCount(methodology, 'propuesta')] : manualProgress;
}

/** Keeps only known stages and fields, trims texts and drops unknown select options. */
export function sanitizeMethodology(input: unknown): Methodology {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as { approach?: unknown; stages?: Record<string, unknown> };
  const approach = APPROACH_KEYS.includes(raw.approach as Approach) ? (raw.approach as Approach) : null;
  const stages: Methodology['stages'] = {};
  for (const stage of STAGES) {
    const value = raw.stages?.[stage.key] as { values?: Record<string, unknown>; done?: unknown } | undefined;
    if (!value) continue;
    const values: Record<string, string | string[]> = {};
    for (const field of stage.fields) {
      const v = value.values?.[field.key];
      if (field.type === 'multi') {
        const list = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && (field.options ?? []).includes(x)) : [];
        if (list.length) values[field.key] = list;
      } else if (typeof v === 'string') {
        const text = v.trim().slice(0, 3000);
        if (field.type === 'select' && text && !(field.options ?? []).includes(text)) continue;
        if (text) values[field.key] = text;
      }
    }
    stages[stage.key] = { values, done: value.done === true };
  }
  return { approach, stages };
}

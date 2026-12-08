import { Check, ChevronDown, Lock } from 'lucide-react';
import { useId, useState } from 'react';
import { cn } from '../../lib/cn';
import {
  ACCEPTED_PROGRESS,
  APPROACH_KEYS,
  APPROACHES,
  missingFields,
  PROPOSAL_PROGRESS,
  STAGES,
  type Approach,
  type FieldDef,
  type Methodology,
  type StageDef,
  type StageValue,
} from '../../lib/methodology';
import type { ProjectStatus } from '../../lib/projects';
import { inputClass, primaryButton, secondaryButton } from '../ui';

type Props = {
  status: ProjectStatus;
  methodology: Methodology;
  busy: boolean;
  onSave: (methodology: Methodology) => Promise<unknown>;
};

/** Progress a stage brings when completed, e.g. "16%" for the first proposal stage. */
function stageTarget(stage: StageDef): number {
  const index = STAGES.filter((s) => s.phase === stage.phase).indexOf(stage);
  return stage.phase === 'propuesta' ? PROPOSAL_PROGRESS[index + 1] : ACCEPTED_PROGRESS[index + 1];
}

/** Research methodology of a project: approach and stages; completed stages set the progress. */
export function MethodologyEditor({ status, methodology, busy, onSave }: Props) {
  const [draft, setDraft] = useState<Methodology>(methodology);
  const [open, setOpen] = useState<string | null>(null);
  // Radio group name unique per project card.
  const radioName = useId();
  const accepted = status !== 'propuesta';
  const dirty = JSON.stringify(draft) !== JSON.stringify(methodology);

  const setStage = (key: StageDef['key'], value: StageValue) => setDraft((d) => ({ ...d, stages: { ...d.stages, [key]: value } }));
  const setField = (stage: StageDef, field: FieldDef, value: string | string[]) => {
    const current = draft.stages[stage.key] ?? { values: {}, done: false };
    setStage(stage.key, { ...current, values: { ...current.values, [field.key]: value } });
  };
  const saveWith = (stage: StageDef, done: boolean) => {
    const current = draft.stages[stage.key] ?? { values: {}, done: false };
    const next = { ...draft, stages: { ...draft.stages, [stage.key]: { ...current, done } } };
    setDraft(next);
    void onSave(next);
  };

  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <div className="flex items-center justify-between gap-2">
        <h5 className="text-[10px] font-mono uppercase tracking-wider text-ink/60">Metodología de la investigación</h5>
        {dirty && (
          <button type="button" className={cn(primaryButton, 'py-1')} disabled={busy} onClick={() => void onSave(draft)}>
            Guardar cambios
          </button>
        )}
      </div>

      <fieldset className="space-y-1.5">
        <legend className="text-xs font-semibold">Enfoque principal</legend>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
          {APPROACH_KEYS.map((key: Approach) => (
            <label
              key={key}
              className={cn(
                'cursor-pointer rounded-lg border px-2.5 py-2 text-[11px] leading-snug transition-colors',
                draft.approach === key ? 'border-accent bg-accent/10' : 'border-border hover:border-accent/60',
              )}
            >
              <input
                type="radio"
                name={radioName}
                className="sr-only"
                checked={draft.approach === key}
                onChange={() => setDraft((d) => ({ ...d, approach: key }))}
              />
              <span className="block text-xs font-semibold">{APPROACHES[key].label}</span>
              <span className="text-ink/60">{APPROACHES[key].description}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {(['propuesta', 'aceptado'] as const).map((phase) => (
        <div key={phase} className="space-y-1.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold">
            {phase === 'propuesta' ? 'Propuesta · hasta 49%' : 'Proyecto aceptado · del 50% al 74%'}
            {phase === 'aceptado' && !accepted && (
              <span className="flex items-center gap-1 text-[10px] font-normal text-ink/50">
                <Lock className="size-3" aria-hidden /> se habilita cuando el administrador acepte el proyecto
              </span>
            )}
          </p>
          <ol className="space-y-1.5">
            {STAGES.filter((s) => s.phase === phase).map((stage) => {
              const value = draft.stages[stage.key];
              const missing = missingFields(stage, value, draft.approach);
              const locked = phase === 'aceptado' && !accepted;
              const isOpen = open === stage.key;
              const number = STAGES.indexOf(stage) + 1;
              return (
                <li key={stage.key} className="rounded-lg border border-border">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpen(isOpen ? null : stage.key)}
                    className="flex w-full items-center gap-2 px-2.5 py-2 text-left text-xs hover:bg-border/20"
                  >
                    <span
                      className={cn(
                        'flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold',
                        value?.done ? 'bg-emerald-600 text-white' : 'bg-border text-ink/70',
                      )}
                    >
                      {value?.done ? <Check className="size-3" aria-hidden /> : number}
                    </span>
                    <span className="min-w-0 flex-1 font-semibold">{stage.label}</span>
                    <span className="shrink-0 text-[10px] text-ink/50">{value?.done ? 'Completa' : locked ? 'Bloqueada' : `Pendiente · lleva al ${stageTarget(stage)}%`}</span>
                    <ChevronDown className={cn('size-3.5 shrink-0 text-ink/50 transition-transform', isOpen && 'rotate-180')} aria-hidden />
                  </button>
                  {isOpen && (
                    <div className="space-y-2.5 border-t border-border px-2.5 py-2.5">
                      <p className="text-[11px] text-ink/60">{stage.description}</p>
                      {stage.fields.map((field) => (
                        <FieldInput
                          key={field.key}
                          field={field}
                          value={value?.values[field.key]}
                          disabled={value?.done === true}
                          onChange={(v) => setField(stage, field, v)}
                        />
                      ))}
                      {!value?.done && missing.length > 0 && <p className="text-[11px] text-ink/50">Falta: {missing.join(', ')}.</p>}
                      <div className="flex flex-wrap gap-2">
                        {value?.done ? (
                          <button type="button" className={secondaryButton} disabled={busy} onClick={() => saveWith(stage, false)}>
                            Reabrir etapa
                          </button>
                        ) : (
                          <>
                            <button type="button" className={secondaryButton} disabled={busy || !dirty} onClick={() => void onSave(draft)}>
                              Guardar borrador
                            </button>
                            <button
                              type="button"
                              className={primaryButton}
                              disabled={busy || locked || missing.length > 0}
                              onClick={() => saveWith(stage, true)}
                              title={locked ? 'Se habilita cuando el proyecto esté aceptado' : undefined}
                            >
                              Marcar etapa completa
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </div>
  );
}

function FieldInput({
  field,
  value,
  disabled,
  onChange,
}: {
  field: FieldDef;
  value: string | string[] | undefined;
  disabled: boolean;
  onChange: (value: string | string[]) => void;
}) {
  const label = (
    <span className="text-[10px] font-mono uppercase tracking-wider text-ink/60">
      {field.label}
      {field.optional && ' (opcional)'}
      {field.hint && <span className="normal-case tracking-normal text-ink/40"> · {field.hint}</span>}
    </span>
  );

  if (field.type === 'multi') {
    const selected = Array.isArray(value) ? value : [];
    return (
      <fieldset className="space-y-1">
        <legend>{label}</legend>
        <div className="flex flex-wrap gap-1.5">
          {(field.options ?? []).map((option) => {
            const on = selected.includes(option);
            return (
              <button
                key={option}
                type="button"
                disabled={disabled}
                aria-pressed={on}
                onClick={() => onChange(on ? selected.filter((o) => o !== option) : [...selected, option])}
                className={cn(
                  'rounded-full border px-2.5 py-1 text-[11px] disabled:cursor-default',
                  on ? 'border-accent bg-accent text-bg' : 'border-border text-ink/70 hover:border-accent/60',
                )}
              >
                {option}
              </button>
            );
          })}
        </div>
      </fieldset>
    );
  }

  const text = typeof value === 'string' ? value : '';
  return (
    <label className="block space-y-1">
      {label}
      {field.type === 'select' ? (
        <select className={inputClass} value={text} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
          <option value="">Elegir...</option>
          {(field.options ?? []).map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      ) : field.type === 'textarea' ? (
        <textarea className={inputClass} rows={2} maxLength={3000} value={text} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className={inputClass} maxLength={300} value={text} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  );
}

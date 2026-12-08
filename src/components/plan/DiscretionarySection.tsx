import { useState, type FormEvent } from 'react';
import { api } from '../../lib/apiClient';
import type { KpiRecord } from '../../lib/kpis';
import { DISCRETIONARY_SEGMENT } from '../../lib/kpis';
import { inputClass, primaryButton, secondaryButton } from '../ui';

type Props = {
  memberId: string;
  /** Month evaluated, YYYY-MM, and its display name. */
  period: string;
  monthText: string;
  record: KpiRecord | undefined;
  admin: boolean;
  /** Desarrollo members: their area KPIs are not defined yet, so the score is not in a central KPI. */
  devArea: boolean;
  onSaved: () => Promise<void>;
  onError: (error: unknown) => void;
};

/** Administrator's discretionary KPI (0-100) of the month, with a note. Read-only for the team. */
export function DiscretionarySection({ memberId, period, monthText, record, admin, devArea, onSaved, onError }: Props) {
  const current = record?.scoreDiscretionary ?? null;
  const [score, setScore] = useState(current === null ? '' : String(current));
  const [note, setNote] = useState(record?.discretionaryNote ?? '');
  const [busy, setBusy] = useState(false);

  async function save(next: number | null) {
    setBusy(true);
    try {
      await api(`/api/members/${memberId}/discretionary`, 'PUT', { period, score: next, note: next === null ? '' : note });
      await onSaved();
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void save(Number(score));
  }

  return (
    <div className="space-y-3 text-xs">
      <p className="text-ink/60">
        {devArea
          ? 'Calificación de 0 a 100 que pone el administrador cada mes. Se integrará en los KPIs del área de Desarrollo cuando se definan.'
          : 'Calificación de 0 a 100 que pone el administrador cada mes. Es uno de los cuatro componentes del KPI central (25%); si un mes no se evalúa, el KPI central se calcula con los otros tres.'}
      </p>

      <div className="rounded-lg border border-border px-3 py-2">
        <div className="flex items-baseline justify-between">
          <span className="text-[10px] font-mono uppercase tracking-wider text-ink/60">
            Evaluación de <span className="capitalize">{monthText}</span>
          </span>
          <span className="text-lg font-semibold tabular-nums">
            {current ?? 'Sin evaluar'}
            {current !== null && <span className="text-xs font-normal text-ink/50"> / 100</span>}
          </span>
        </div>
        {current !== null && (
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-border/60" aria-hidden>
            <div className="h-full rounded-full" style={{ width: `${current}%`, backgroundColor: DISCRETIONARY_SEGMENT.color }} />
          </div>
        )}
        {record?.discretionaryNote && <p className="mt-2 whitespace-pre-wrap text-ink/70">{record.discretionaryNote}</p>}
      </div>

      {admin ? (
        <form onSubmit={submit} className="space-y-2 rounded-lg border border-border p-3">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={score === '' ? 0 : Number(score)}
              onChange={(e) => setScore(e.target.value)}
              className="min-w-40 flex-1 accent-[#283d8c]"
              aria-label="Calificación discrecional"
            />
            <input
              className={`${inputClass} w-20`}
              type="number"
              min={0}
              max={100}
              step={1}
              value={score}
              onChange={(e) => setScore(e.target.value)}
              aria-label="Calificación (0 a 100)"
              required
            />
          </div>
          <textarea
            className={inputClass}
            rows={2}
            maxLength={2000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Comentario de la evaluación (opcional)"
            aria-label="Comentario"
          />
          <div className="flex gap-2">
            <button type="submit" className={primaryButton} disabled={busy || score === ''}>
              {busy ? 'Guardando...' : 'Guardar evaluación'}
            </button>
            {current !== null && (
              <button
                type="button"
                className={secondaryButton}
                disabled={busy}
                onClick={() => {
                  if (window.confirm('¿Quitar la evaluación de este mes?')) void save(null);
                }}
              >
                Quitar evaluación
              </button>
            )}
          </div>
        </form>
      ) : (
        <p className="text-[11px] text-ink/50">Solo un administrador puede poner esta calificación.</p>
      )}
    </div>
  );
}

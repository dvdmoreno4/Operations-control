import { useState, type FormEvent } from 'react';
import { api } from '../../lib/apiClient';
import { DISCRETIONARY_SEGMENT, type DiscretionaryEvaluation } from '../../lib/kpis';
import { semesterLabel } from '../../lib/semester';
import { inputClass, primaryButton, secondaryButton } from '../ui';

type Props = {
  memberId: string;
  /** Semester evaluated, YYYY-H1 | YYYY-H2. */
  semester: string;
  evaluation: DiscretionaryEvaluation | undefined;
  admin: boolean;
  /** Desarrollo members: their area KPIs are not defined yet, so the score is not in a semester KPI. */
  devArea: boolean;
  onSaved: () => Promise<void>;
  onError: (error: unknown) => void;
};

/** Administrator's discretionary evaluation (0-100) of the semester, with a note. Read-only for the team. */
export function DiscretionarySection({ memberId, semester, evaluation, admin, devArea, onSaved, onError }: Props) {
  const current = evaluation?.score ?? null;
  const [score, setScore] = useState(current === null ? '' : String(current));
  const [note, setNote] = useState(evaluation?.note ?? '');
  const [busy, setBusy] = useState(false);

  async function save(next: number | null) {
    setBusy(true);
    try {
      await api(`/api/members/${memberId}/discretionary`, 'PUT', { semester, score: next, note: next === null ? '' : note });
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
          ? 'Calificación de 0 a 100 que pone el administrador una vez por semestre. Se integrará en los KPIs del área de Desarrollo cuando se definan.'
          : 'Calificación de 0 a 100 que pone el administrador una vez por semestre. Se promedia con el KPI calculado del trabajador: KPI general del semestre = (KPI calculado + evaluación) / 2. Los KPIs mensuales no la incluyen; sin evaluación, el KPI general es el KPI calculado.'}
      </p>

      <div className="rounded-lg border border-border px-3 py-2">
        <div className="flex items-baseline justify-between">
          <span className="text-[10px] font-mono uppercase tracking-wider text-ink/60">Semestre {semesterLabel(semester)}</span>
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
        {evaluation?.note && <p className="mt-2 whitespace-pre-wrap text-ink/70">{evaluation.note}</p>}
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
              aria-label="Calificación discrecional del semestre"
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
              {busy ? 'Guardando...' : 'Guardar evaluación del semestre'}
            </button>
            {current !== null && (
              <button
                type="button"
                className={secondaryButton}
                disabled={busy}
                onClick={() => {
                  if (window.confirm('¿Quitar la evaluación de este semestre?')) void save(null);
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

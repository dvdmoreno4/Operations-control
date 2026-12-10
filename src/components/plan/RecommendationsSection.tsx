import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api } from '../../lib/apiClient';
import { RECOMMENDATION_ANNUAL_GOAL_PCT } from '../../lib/goals';
import { recommendationScore, type InvestmentRecommendation } from '../../lib/recommendations';
import { Field, inputClass, primaryButton, secondaryButton } from '../ui';

type Props = {
  memberId: string;
  /** Month shown, YYYY-MM. */
  period: string;
  onScoreChanged: () => Promise<void>;
  onError: (error: unknown) => void;
  /** Annual return goal of the recommendations, in % (15 sin operación, 25 for members who trade). */
  annualGoalPct?: number;
  /** Note under the summary, e.g. how the score enters the operational KPI. */
  note?: string;
};

const pct = (v: number) => `${v > 0 ? '+' : ''}${String(v).replace('.', ',')} %`;

/**
 * Investment recommendations of a member. The goal is annual: the score of a month is the return of the
 * year to date (each month's average return added up) over the share of the goal due by that month.
 */
export function RecommendationsSection({ memberId, period, onScoreChanged, onError, annualGoalPct = RECOMMENDATION_ANNUAL_GOAL_PCT, note }: Props) {
  const [items, setItems] = useState<InvestmentRecommendation[] | null>(null);

  const load = useCallback(async () => {
    try {
      setItems((await api<{ recommendations: InvestmentRecommendation[] }>(`/api/members/${memberId}/recommendations`)).recommendations);
    } catch (e) {
      onError(e);
    }
  }, [memberId, onError]);

  useEffect(() => {
    void load();
  }, [load]);

  async function run(action: () => Promise<unknown>) {
    try {
      await action();
      await Promise.all([load(), onScoreChanged()]);
      return true;
    } catch (e) {
      onError(e);
      return false;
    }
  }

  const month = (items ?? []).filter((r) => r.period === period);
  const score = recommendationScore(items ?? [], period, annualGoalPct);

  return (
    <div className="space-y-3 text-xs">
      <div className="rounded-lg border border-border px-3 py-2">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[10px] font-mono uppercase tracking-wider text-ink/60">Acumulado del año</span>
          <span className="text-sm font-semibold tabular-nums">
            {score.ytdReturn === null ? 'Sin resultados' : pct(score.ytdReturn)}
            <span className="text-xs font-normal text-ink/50">
              {' '}
              de {pct(score.dueGoalPct)} esperado · nota {score.score} / 100
            </span>
          </span>
        </div>
        <p className="mt-1 text-ink/60">
          Meta anual mínima {annualGoalPct} %: a cada mes le toca su parte ({pct(score.dueGoalPct)} a {period.slice(0, 4)}-{period.slice(5, 7)}; a
          mitad de año {pct(annualGoalPct / 2)}). El acumulado suma la rentabilidad media de cada mes desde enero. Este mes:{' '}
          {score.averageReturn === null ? 'sin resultados' : pct(score.averageReturn)} ({score.withResult} de {score.total} con resultado).
        </p>
        {note && <p className="mt-1 text-ink/60">{note}</p>}
      </div>

      {items === null ? (
        <p className="text-sm text-ink/60">Cargando recomendaciones...</p>
      ) : month.length === 0 ? (
        <p className="text-ink/60">Sin recomendaciones de inversión este mes.</p>
      ) : (
        <ul className="space-y-2">
          {month.map((item) => (
            <RecommendationItem key={`${item.id}-${item.returnPct}`} item={item} run={run} />
          ))}
        </ul>
      )}

      <NewRecommendation memberId={memberId} period={period} run={run} />
    </div>
  );
}

function RecommendationItem({ item, run }: { item: InvestmentRecommendation; run: (action: () => Promise<unknown>) => Promise<boolean> }) {
  const [returnPct, setReturnPct] = useState(item.returnPct === null ? '' : String(item.returnPct));
  const [busy, setBusy] = useState(false);
  const changed = returnPct !== (item.returnPct === null ? '' : String(item.returnPct));

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    await run(() => api(`/api/recommendations/${item.id}`, 'PATCH', { returnPct: returnPct === '' ? null : Number(returnPct) }));
    setBusy(false);
  }

  return (
    <li className="space-y-2 rounded-lg border border-border p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">{item.asset}</p>
          {item.description && <p className="whitespace-pre-wrap text-ink/70">{item.description}</p>}
        </div>
        <button
          type="button"
          className={`${secondaryButton} hover:text-danger`}
          disabled={busy}
          onClick={() => {
            if (window.confirm(`¿Borrar la recomendación de ${item.asset}?`)) void run(() => api(`/api/recommendations/${item.id}`, 'DELETE'));
          }}
        >
          Borrar
        </button>
      </div>
      <form onSubmit={save} className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-ink/60">
          Rentabilidad (%)
          <input
            className={`${inputClass} w-24`}
            type="number"
            step="0.01"
            min={-100}
            max={1000}
            value={returnPct}
            onChange={(e) => setReturnPct(e.target.value)}
            placeholder="Pendiente"
            aria-label={`Rentabilidad de ${item.asset}`}
          />
        </label>
        {changed && (
          <button type="submit" className={primaryButton} disabled={busy}>
            {busy ? 'Guardando...' : 'Guardar resultado'}
          </button>
        )}
      </form>
    </li>
  );
}

function NewRecommendation({ memberId, period, run }: { memberId: string; period: string; run: (action: () => Promise<unknown>) => Promise<boolean> }) {
  const [asset, setAsset] = useState('');
  const [description, setDescription] = useState('');
  const [returnPct, setReturnPct] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const ok = await run(() =>
      api(`/api/members/${memberId}/recommendations`, 'POST', { period, asset, description, returnPct: returnPct === '' ? null : Number(returnPct) }),
    );
    setBusy(false);
    if (ok) {
      setAsset('');
      setDescription('');
      setReturnPct('');
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2 rounded-lg border border-dashed border-border p-3">
      <p className="text-[10px] font-mono uppercase tracking-wider text-ink/60">Nueva recomendación de inversión</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_8rem]">
        <Field label="Activo">
          <input className={inputClass} value={asset} onChange={(e) => setAsset(e.target.value)} maxLength={80} placeholder="Ej.: AAPL, oro, EUR/USD" required />
        </Field>
        <Field label="Rentabilidad (%)">
          <input
            className={inputClass}
            type="number"
            step="0.01"
            min={-100}
            max={1000}
            value={returnPct}
            onChange={(e) => setReturnPct(e.target.value)}
            placeholder="Pendiente"
          />
        </Field>
      </div>
      <Field label="Descripción">
        <textarea className={inputClass} rows={2} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>
      <button type="submit" className={primaryButton} disabled={busy || !asset.trim()}>
        {busy ? 'Guardando...' : 'Añadir recomendación'}
      </button>
    </form>
  );
}

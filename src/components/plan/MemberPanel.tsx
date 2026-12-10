import { FileText, FolderKanban, Gauge, Handshake, Inbox, Monitor, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { DiscretionarySection } from './DiscretionarySection';
import { openReport } from '../../lib/reportLink';
import { RECOMMENDATION_ANNUAL_GOAL_PCT, SCREEN_HOURS_GOAL } from '../../lib/goals';
import { OPERATIVE_RECOMMENDATIONS_WEIGHT } from '../../lib/recommendations';
import { ScreenTimeSection } from './ScreenTimeSection';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { api } from '../../lib/apiClient';
import { areaOfStation, DEPARTMENTS, STATIONS, findStation } from '../../lib/floorplan';
import { decodeDepartment, departmentOptions, encodeDepartment } from '../../lib/departmentOptions';
import { RecommendationsSection } from './RecommendationsSection';
import {
  centralScore,
  compliance,
  COMMERCIAL_GOAL,
  extraOf,
  KPI_PROFILES,
  memberProfile,
  SEGMENT_INFO,
  segmentsOf,
  segmentValue,
  kpiShares,
  segmentWeightOf,
  type ScoreSegmentKey,
  sharePercent,
  computedScore,
  DISCRETIONARY_SEGMENT,
  EMPTY_KPIS,
  memberDepartment,
  SCORE_SEGMENTS,
  totalScore,
  type DiscretionaryEvaluation,
  type KpiRecord,
  type KpiValues,
  type Member,
} from '../../lib/kpis';
import { Collapsible, Field, inputClass, money, primaryButton, secondaryButton, SignedMoney, SignedPercent, TableFrame, Td, Th } from '../ui';
import { ActivitiesSection } from './ActivitiesSection';
import { IbReportSection } from './ib/IbReportSection';
import { ProjectsSection } from './ProjectsSection';
import { RequestsSection } from './RequestsSection';
import { ScoreBar } from './ScoreBar';
import { SemesterProgress } from './StatsPanels';
import { cn } from '../../lib/cn';
import { average, monthsOf, semesterLabel, semesterOf } from '../../lib/semester';
import { aggregateByMember } from '../../lib/stats';
import { ACTIVITY_INFO, ACTIVITY_KINDS, MAX_ACTIVITY_BONUS, MAX_ACTIVITY_PENALTY, type ActivityKind } from '../../lib/activities';
import { COLLAB_BONUS_PER_PROJECT, MAX_COLLAB_BONUS } from '../../lib/projects';

type Shared = { onChanged: () => Promise<void>; onError: (error: unknown) => void };

const currentMonth = () => new Date().toISOString().slice(0, 7);

/** For Operadores externos sin operación colaboración comercial is a KPI, outside the extraordinary activities. */
const COMMERCIAL_KINDS: readonly ActivityKind[] = ['colaboracion_comercial'];
const EXTRA_KINDS_WITHOUT_COMMERCIAL = ACTIVITY_KINDS.filter((kind) => kind !== 'colaboracion_comercial');

export const monthLabel = (period: string) =>
  new Date(`${period}-01T00:00:00Z`).toLocaleDateString('es', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export function MemberPanel({
  stationId,
  member,
  members,
  admin,
  ...shared
}: Shared & { stationId: string | null; member: Member | undefined; members: Member[]; admin: boolean }) {
  if (!stationId) {
    return (
      <section className="glass rounded-xl p-6 text-sm text-ink/60">
        Haz clic en una estación de computadora del plano para consultar su expediente.
      </section>
    );
  }
  const station = findStation(stationId);
  const departmentKey = member ? memberDepartment(member) : station?.department;
  const department = departmentKey ? DEPARTMENTS[departmentKey] : null;

  return (
    <section className="glass rounded-xl p-4 sm:p-6 space-y-5">
      <header className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-ink/60">
        <span className="size-2.5 rounded-sm" style={{ backgroundColor: department?.color }} />
        {department?.label}
        {member?.withoutOperation ? ' sin operación' : ''} · Estación {stationId}
      </header>
      {member ? (
        <MemberFile key={member.id} member={member} members={members} admin={admin} {...shared} />
      ) : (
        <AssignForm key={stationId} stationId={stationId} {...shared} />
      )}
    </section>
  );
}

function AssignForm({ stationId, onChanged, onError }: Shared & { stationId: string }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api('/api/members', 'POST', { stationId, name, role });
      await onChanged();
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm">
        <span className="inline-block size-2.5 rounded-full bg-slate-400 blur-[1px] mr-2 align-middle" />
        Estación vacía. Asigna un miembro para abrir su expediente.
      </p>
      <Field label="Nombre">
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
      </Field>
      <Field label="Cargo">
        <input className={inputClass} value={role} onChange={(e) => setRole(e.target.value)} maxLength={80} />
      </Field>
      <button type="submit" className={primaryButton} disabled={busy || !name.trim()}>
        {busy ? 'Guardando...' : 'Asignar miembro'}
      </button>
    </form>
  );
}

function MemberFile({ member, members, admin, onChanged, onError }: Shared & { member: Member; members: Member[]; admin: boolean }) {
  const [editing, setEditing] = useState(false);
  const [rawRecords, setRecords] = useState<KpiRecord[] | null>(null);
  // Every record is scored with the member's KPI profile (operativo or sin operación).
  const profile = memberProfile(member);
  const records = useMemo(() => rawRecords?.map((r) => ({ ...r, profile })) ?? null, [rawRecords, profile]);
  /** Administrator's semester evaluations of this member. */
  const [evaluations, setEvaluations] = useState<DiscretionaryEvaluation[]>([]);
  const [period, setPeriod] = useState(member.latestPeriod ?? currentMonth());

  const loadRecords = useCallback(async () => {
    try {
      const data = await api<{ records: KpiRecord[]; evaluations?: DiscretionaryEvaluation[] }>(`/api/members/${member.id}/kpis`);
      setEvaluations(data.evaluations ?? []);
      setRecords(data.records);
    } catch (e) {
      onError(e);
    }
  }, [member.id, onError]);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  async function remove() {
    if (!window.confirm(`¿Quitar a ${member.name} de la estación ${member.stationId}? Se borran también sus KPIs.`)) return;
    try {
      await api(`/api/members/${member.id}`, 'DELETE');
      await onChanged();
    } catch (e) {
      onError(e);
    }
  }

  const record = records?.find((r) => r.period === period);
  const values: KpiRecord = record ?? { ...EMPTY_KPIS, period, profile };
  const refresh = async () => {
    await loadRecords();
    await onChanged();
  };
  const scoreChip = (score: number | null | undefined) => (
    <span className="rounded-full bg-border/50 px-2 py-0.5 font-semibold tabular-nums text-ink">{record ? `${score ?? 0} / 100` : 'Sin datos'}</span>
  );

  // Desarrollo de software e IA has its own KPIs (still to be defined): none of the Operaciones ones.
  const isDev = areaOfStation(member.stationId) === 'desarrollo';

  const header = editing ? (
    <EditMember member={member} members={members} onDone={() => setEditing(false)} onChanged={onChanged} onError={onError} />
  ) : (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{member.name}</h2>
        {member.role && <p className="text-xs text-ink/60">{member.role}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {!isDev && (
          <>
            <label className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-wider text-ink/60">
              Mes
              <input
                className={cn(inputClass, 'w-auto py-1 text-xs')}
                type="month"
                value={period}
                onChange={(e) => e.target.value && setPeriod(e.target.value)}
              />
            </label>
            <button
              type="button"
              className={cn(secondaryButton, 'flex items-center gap-1.5')}
              onClick={() => openReport({ kind: 'member', memberId: member.id }, period)}
              title={`Informe de ${member.name}`}
            >
              <FileText className="size-3.5" aria-hidden />
              Informe
            </button>
          </>
        )}
        <button type="button" className={secondaryButton} onClick={() => setEditing(true)}>
          Editar
        </button>
        <button type="button" className={`${secondaryButton} hover:text-danger`} onClick={() => void remove()}>
          Quitar
        </button>
      </div>
    </div>
  );

  const requests = (
    <Collapsible
      title="Solicitudes y recomendaciones"
      icon={Inbox}
      defaultOpen={isDev}
      summary={
        member.pendingRequests > 0 || (member.inProgressRequests ?? 0) > 0 ? (
          <span className="flex gap-1.5">
            {member.pendingRequests > 0 && (
              <span className="rounded-full bg-red-600 px-2 py-0.5 font-semibold text-white">{member.pendingRequests} pendientes</span>
            )}
            {(member.inProgressRequests ?? 0) > 0 && (
              <span className="rounded-full bg-amber-500 px-2 py-0.5 font-semibold text-[#0b1120]">{member.inProgressRequests} en proceso</span>
            )}
          </span>
        ) : (
          <span className="text-ink/50">Sin pendientes</span>
        )
      }
    >
      <RequestsSection memberId={member.id} admin={admin} onChanged={onChanged} onError={onError} />
    </Collapsible>
  );

  // Administrator's discretionary evaluation (0-100), once per semester: every member, in both areas.
  const semester = semesterOf(period);
  const evaluation = evaluations.find((e) => e.semester === semester);
  // Share of each KPI in the general KPI (depends on whether the semester has an evaluation).
  const shares = kpiShares(Boolean(evaluation), profile);
  const componentShare = (key: ScoreSegmentKey) =>
    evaluation
      ? `${sharePercent(segmentWeightOf(key, profile))} del KPI mensual · ${sharePercent(shares[key] ?? 0)} del semestral`
      : `${sharePercent(shares[key] ?? 0)} del KPI`;
  const withoutOperation = profile !== 'operativo';
  const commercialIsKpi = KPI_PROFILES[profile].commercialIsKpi;
  const discretionary = (
    <Collapsible
      title={`Evaluación semestral del administrador · ${semesterLabel(semester)}`}
      icon={ShieldCheck}
      share={isDev ? undefined : evaluation ? `${sharePercent(shares.evaluation)} del KPI semestral` : '50 % del KPI semestral al evaluarse'}
      summary={
        <span className="rounded-full bg-border/50 px-2 py-0.5 font-semibold tabular-nums text-ink">
          {evaluation ? `${evaluation.score} / 100` : 'Sin evaluar'}
        </span>
      }
    >
      <DiscretionarySection
        key={`${semester}-${evaluation?.score ?? 'x'}-${evaluation?.note ?? ''}`}
        memberId={member.id}
        semester={semester}
        evaluation={evaluation}
        admin={admin}
        devArea={isDev}
        onSaved={refresh}
        onError={onError}
      />
    </Collapsible>
  );

  if (isDev) {
    return (
      <div className="space-y-4">
        {header}
        <p className="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-ink/60">
          Área de Desarrollo de software e IA: sus KPIs son independientes de Operaciones y están pendientes de definir.
        </p>
        <div className="space-y-2">
          {discretionary}
          {requests}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {header}

      {records === null ? (
        <p className="text-sm text-ink/60">Cargando expediente...</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="rounded-xl border border-border p-4">
            <SemesterKpi records={records} period={period} evaluation={evaluation} onSelect={setPeriod} />
          </div>
          <MonthSummary values={values} period={period} hasRecord={Boolean(record)} />
        </div>
      )}

      <div className="space-y-2">
        <Collapsible title="KPI del mes: detalle y registro" icon={Gauge} summary={scoreChip(totalScore(values))}>
          {records === null ? (
            <p className="text-sm text-ink/60">Cargando...</p>
          ) : (
            <div className="space-y-5">
              <ScoreBar values={values} />
              {record ? <KpiTiles record={record} /> : <p className="text-sm text-ink/60">Sin KPIs registrados para {monthLabel(period)}.</p>}
              <KpiForm
                key={`${member.id}-${period}-${records.length}`}
                memberId={member.id}
                period={period}
                initial={values}
                onSaved={refresh}
                onError={onError}
              />
              <History records={records} selected={period} onSelect={setPeriod} />
            </div>
          )}
        </Collapsible>

        {discretionary}

        {withoutOperation && (
          <p className="rounded-xl border border-dashed border-border px-4 py-3 text-xs text-ink/60">
            Perfil <span className="font-semibold text-ink">{KPI_PROFILES[profile].label}</span>: KPI ={' '}
            {KPI_PROFILES[profile].segments.map((s) => `${SEGMENT_INFO[s.key].label} ${sharePercent(s.weight)}`).join(' · ')}.
          </p>
        )}

        {commercialIsKpi && (
          <Collapsible
            title="Colaboración comercial (KPI)"
            icon={Handshake}
            share={componentShare('scoreCommercial')}
            summary={scoreChip(segmentValue(values, 'scoreCommercial'))}
          >
            <div className="space-y-2 text-xs">
              <p className="text-ink/60">
                Para este perfil la colaboración comercial es un KPI, no una actividad extraordinaria: cada colaboración comercial realizada en el mes
                suma {100 / COMMERCIAL_GOAL} puntos y con {COMMERCIAL_GOAL} se llega a 100. Regístralas aquí; un administrador las marca como
                realizadas.
              </p>
              <p className="text-sm font-semibold tabular-nums">
                {values.commercialDone ?? 0} de {COMMERCIAL_GOAL} colaboraciones comerciales realizadas en {monthLabel(period)}
              </p>
              <ActivitiesSection
                memberId={member.id}
                period={period}
                admin={admin}
                onScoreChanged={refresh}
                onError={onError}
                kinds={COMMERCIAL_KINDS}
                mode="kpi"
              />
            </div>
          </Collapsible>
        )}

        {withoutOperation ? (
          <Collapsible
            title="Resultados operativos · Recomendaciones de inversión"
            icon={TrendingUp}
            share={componentShare('scoreRecommendations')}
            summary={scoreChip(segmentValue(values, 'scoreRecommendations'))}
          >
            <RecommendationsSection memberId={member.id} period={period} onScoreChanged={refresh} onError={onError} />
          </Collapsible>
        ) : (
          <Collapsible
            title="Resultados operativos · IB y MetaTrader 5"
            icon={TrendingUp}
            share={componentShare('scoreOperational')}
            summary={scoreChip(record?.scoreOperational)}
          >
            <IbReportSection memberId={member.id} onError={onError} onScored={refresh} />
            <div className="mt-4 space-y-2 border-t border-border pt-4">
              <h4 className="text-[11px] font-mono uppercase tracking-widest text-accent">Rendimiento por recomendaciones de inversión</h4>
              <RecommendationsSection
                memberId={member.id}
                period={period}
                onScoreChanged={refresh}
                onError={onError}
                annualGoalPct={RECOMMENDATION_ANNUAL_GOAL_PCT}
                note={`Es el ${Math.round(OPERATIVE_RECOMMENDATIONS_WEIGHT * 100)} % de los resultados operativos del mes (sustituye a "Disciplina"); el resto sale de los informes de IB y MetaTrader 5 (rentabilidad, riesgo y consistencia).`}
              />
            </div>
          </Collapsible>
        )}

        <Collapsible
          title="Tiempo en pantalla"
          icon={Monitor}
          share={componentShare('scoreScreenTime')}
          summary={
            <span className="rounded-full bg-border/50 px-2 py-0.5 font-semibold tabular-nums text-ink">
              {record?.screenHours ?? 0} / {SCREEN_HOURS_GOAL} h
            </span>
          }
        >
          {records === null ? (
            <p className="text-sm text-ink/60">Cargando...</p>
          ) : (
            <ScreenTimeSection key={period} memberId={member.id} period={period} records={records} onSaved={refresh} onError={onError} />
          )}
        </Collapsible>

        <Collapsible
          title="Proyectos"
          icon={FolderKanban}
          share={`${componentShare('scoreProjects')} · colaboración: +${COLLAB_BONUS_PER_PROJECT} por proyecto (máx. +${MAX_COLLAB_BONUS})`}
          summary={scoreChip(record?.scoreProjects)}
        >
          <ProjectsSection memberId={member.id} period={period} admin={admin} members={members} onScoreChanged={refresh} onError={onError} />
        </Collapsible>

        <Collapsible
          title="Actividades extraordinarias"
          icon={Sparkles}
          share={
            commercialIsKpi
              ? `Plus: +${MAX_ACTIVITY_BONUS - ACTIVITY_INFO.colaboracion_comercial.maxBonus} / −${MAX_ACTIVITY_PENALTY} pts (comercial va al KPI)`
              : `Plus: +${MAX_ACTIVITY_BONUS} / −${MAX_ACTIVITY_PENALTY} pts`
          }
          summary={
            <span
              className={cn(
                'rounded-full px-2 py-0.5 font-semibold tabular-nums',
                extraOf(values) < 0 ? 'bg-red-50 text-danger' : extraOf(values) > 0 ? 'bg-violet-50 text-violet-700' : 'bg-border/50 text-ink',
              )}
            >
              {extraOf(values) > 0 ? '+' : extraOf(values) < 0 ? '−' : '±'}
              {Math.abs(extraOf(values))} pts
            </span>
          }
        >
          <ActivitiesSection
            memberId={member.id}
            period={period}
            admin={admin}
            onScoreChanged={refresh}
            onError={onError}
            kinds={commercialIsKpi ? EXTRA_KINDS_WITHOUT_COMMERCIAL : ACTIVITY_KINDS}
          />
        </Collapsible>

        {requests}
      </div>
    </div>
  );
}

/** Monthly KPI at a glance: total, central KPI, each segment, the activities adjustment and the collaboration bonus. */
function MonthSummary({ values, period, hasRecord }: { values: KpiRecord; period: string; hasRecord: boolean }) {
  const total = totalScore(values);
  const central = centralScore(values);
  const extra = extraOf(values);
  const collab = values.scoreCollab ?? 0;
  return (
    <div className="space-y-3 rounded-xl border border-border p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h4 className="text-[11px] font-mono uppercase tracking-widest text-accent">
          KPI mensual · <span className="capitalize">{monthLabel(period)}</span>
        </h4>
        <span className="text-2xl font-semibold tabular-nums">
          {hasRecord ? total : '-'}
          <span className="text-sm text-ink/50"> / 100</span>
        </span>
      </div>
      <ul className="space-y-1.5 text-xs">
        {segmentsOf(values).map(({ key }) => {
          const { label, color } = SEGMENT_INFO[key];
          const value = segmentValue(values, key);
          return (
            <li key={key} className="grid grid-cols-[9rem_1fr_2.5rem] items-center gap-2">
              <span className="flex items-center gap-1.5 truncate text-ink/70" title={label}>
                <span className="size-2 shrink-0 rounded-sm" style={{ backgroundColor: color }} />
                {label}
              </span>
              <div className="h-1.5 overflow-hidden rounded-full bg-border/60" aria-hidden>
                <div className="h-full rounded-full" style={{ width: `${value}%`, backgroundColor: color }} />
              </div>
              <span className="text-right font-semibold tabular-nums">{value}</span>
            </li>
          );
        })}
      </ul>
      <p className="border-t border-border pt-2 text-[11px] text-ink/60">
        KPI central {central}
        {extra !== 0 && (
          <span className={cn('font-semibold', extra < 0 ? 'text-danger' : 'text-violet-700')}>
            {' '}
            {extra > 0 ? '+' : '−'} {Math.abs(extra)} actividades extraordinarias
          </span>
        )}
        {collab > 0 && <span className="font-semibold text-sky-700"> + {collab} colaboración en proyectos</span>}
      </p>
    </div>
  );
}

/**
 * Individual semester KPI: the semester averages of operativa, proyectos and pantalla plus, when there is
 * one, the administrator's semester evaluation (25% each), with the bonuses on top. Strip per month.
 */
function SemesterKpi({
  records,
  period,
  evaluation,
  onSelect,
}: {
  records: KpiRecord[];
  period: string;
  evaluation: DiscretionaryEvaluation | undefined;
  onSelect: (period: string) => void;
}) {
  const semester = semesterOf(period);
  const months = monthsOf(semester);
  const byMonth = new Map(records.map((r) => [r.period, totalScore(r)]));
  const inSemester = records.filter((r) => months.includes(r.period)).map((r) => ({ ...r, memberId: 'self' }));
  const [aggregate] = aggregateByMember(inSemester, evaluation ? [{ ...evaluation, memberId: 'self' }] : []);
  const avgScore = aggregate ? totalScore(aggregate) : null;

  return (
    <div className="space-y-2">
      <h4 className="text-[11px] font-mono uppercase tracking-widest text-accent">KPI semestral · {semesterLabel(semester)}</h4>
      <p className="text-[11px] text-ink/50">Pulsa un mes para ver su KPI mensual.</p>
      <SemesterProgress semester={semester} avgScore={avgScore} />
      <p className="flex items-center gap-1.5 text-[11px] text-ink/60">
        <span className="size-2 shrink-0 rounded-sm" style={{ backgroundColor: DISCRETIONARY_SEGMENT.color }} />
        {evaluation && aggregate
          ? `KPI general = promedio de KPI calculado ${computedScore(aggregate)} y evaluación del administrador ${evaluation.score}.`
          : evaluation
            ? `Evaluación del administrador: ${evaluation.score} / 100 (se promedia cuando haya KPIs del semestre).`
            : 'Evaluación del administrador pendiente: el KPI general es el KPI calculado hasta que se ponga.'}
      </p>
      <div className="grid grid-cols-6 gap-1" role="group" aria-label="Meses del semestre">
        {months.map((m) => {
          const score = byMonth.get(m);
          return (
            <button
              key={m}
              type="button"
              onClick={() => onSelect(m)}
              aria-pressed={m === period}
              className={cn(
                'rounded-md border px-1 py-1 text-center text-[10px] leading-tight',
                m === period ? 'border-accent bg-accent/10' : 'border-border hover:border-accent/60',
              )}
            >
              <span className="block capitalize text-ink/60">{new Date(`${m}-01T00:00:00Z`).toLocaleDateString('es', { month: 'short', timeZone: 'UTC' })}</span>
              <span className="block font-semibold tabular-nums">{score ?? '-'}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function EditMember({
  member,
  members,
  onDone,
  onChanged,
  onError,
}: Shared & { member: Member; members: Member[]; onDone: () => void }) {
  const [name, setName] = useState(member.name);
  const [role, setRole] = useState(member.role);
  const [stationId, setStationId] = useState(member.stationId);
  /** '' = same department as the station, operating; otherwise an encoded department choice. */
  const [department, setDepartment] = useState<string>(() => {
    const withoutOperation = Boolean(member.withoutOperation);
    const key = member.departmentKey ?? (withoutOperation ? findStation(member.stationId)?.department : undefined);
    return key ? encodeDepartment({ departmentKey: key, withoutOperation }) : '';
  });
  const [busy, setBusy] = useState(false);

  const freeStations = useMemo(() => {
    const taken = new Set(members.filter((m) => m.id !== member.id).map((m) => m.stationId));
    // A member only moves within their own area, so areas never mix their KPIs.
    const area = areaOfStation(member.stationId);
    return STATIONS.filter((s) => s.area === area && !taken.has(s.id));
  }, [members, member.id]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const choice = department ? decodeDepartment(department) : null;
      await api(`/api/members/${member.id}`, 'PATCH', {
        name,
        role,
        stationId,
        departmentKey: choice?.departmentKey ?? null,
        withoutOperation: choice?.withoutOperation ?? false,
      });
      await onChanged();
      onDone();
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border border-border p-4">
      <Field label="Nombre">
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
      </Field>
      <Field label="Cargo">
        <input className={inputClass} value={role} onChange={(e) => setRole(e.target.value)} maxLength={80} />
      </Field>
      <Field label="Departamento">
        <select className={inputClass} value={department} onChange={(e) => setDepartment(e.target.value)}>
          <option value="">El del puesto ({DEPARTMENTS[findStation(stationId)?.department ?? 'ia_cfd'].short})</option>
          {departmentOptions(areaOfStation(stationId)).map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Estación">
        <select className={inputClass} value={stationId} onChange={(e) => setStationId(e.target.value)}>
          {freeStations.map((s) => (
            <option key={s.id} value={s.id}>
              {s.id} · {DEPARTMENTS[s.department].short}
            </option>
          ))}
        </select>
      </Field>
      <div className="flex gap-2">
        <button type="submit" className={primaryButton} disabled={busy || !name.trim()}>
          {busy ? 'Guardando...' : 'Guardar'}
        </button>
        <button type="button" className={secondaryButton} onClick={onDone}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

function Tile({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border px-3 py-2">
      <div className="text-[10px] font-mono uppercase tracking-wider text-ink/60">{label}</div>
      <div className="mt-1 text-sm font-semibold tabular-nums">{children}</div>
    </div>
  );
}

function KpiTiles({ record }: { record: KpiRecord }) {
  const rate = compliance(record);
  return (
    <div className="space-y-4">
      <KpiGroup title="Operaciones y volumen">
        <Tile label="Operaciones">{record.operationsCount}</Tile>
        <Tile label="Volumen">{money(record.volume)}</Tile>
      </KpiGroup>
      <KpiGroup title="P&L y rentabilidad">
        <Tile label="P&L">
          <SignedMoney value={record.pnl} />
        </Tile>
        <Tile label="Rentabilidad">
          <SignedPercent value={record.pnlPct} />
        </Tile>
      </KpiGroup>
      <KpiGroup title="Metas y cumplimiento">
        <Tile label="Meta">{money(record.goal)}</Tile>
        <Tile label="Alcanzado">{money(record.achieved)}</Tile>
        <Tile label="Cumplimiento">
          <span className={rate !== null && rate < 100 ? 'text-danger' : 'text-accent'}>{rate === null ? 'Sin meta' : `${rate}%`}</span>
        </Tile>
      </KpiGroup>
      <KpiGroup title="Errores e incidencias">
        <Tile label="Errores">
          <span className={record.errors > 0 ? 'text-danger' : undefined}>{record.errors}</span>
        </Tile>
        <Tile label="Incidencias">
          <span className={record.incidents > 0 ? 'text-danger' : undefined}>{record.incidents}</span>
        </Tile>
      </KpiGroup>
      {record.notes && <p className="whitespace-pre-wrap rounded-lg bg-border/30 px-3 py-2 text-xs">{record.notes}</p>}
    </div>
  );
}

function KpiGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <h4 className="text-[11px] font-mono uppercase tracking-widest text-accent">{title}</h4>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{children}</div>
    </div>
  );
}

type NumericKey = Exclude<keyof KpiValues, 'notes'>;

const FORM_FIELDS: { key: NumericKey; label: string; step: string; min?: number; max?: number }[] = [
  { key: 'operationsCount', label: 'Operaciones', step: '1', min: 0 },
  { key: 'volume', label: 'Volumen', step: '0.01', min: 0 },
  { key: 'pnl', label: 'P&L', step: '0.01' },
  { key: 'pnlPct', label: 'Rentabilidad %', step: '0.01' },
  { key: 'goal', label: 'Meta', step: '0.01', min: 0 },
  { key: 'achieved', label: 'Alcanzado', step: '0.01' },
  { key: 'errors', label: 'Errores', step: '1', min: 0 },
  { key: 'incidents', label: 'Incidencias', step: '1', min: 0 },
  ...SCORE_SEGMENTS.map((segment) => ({ key: segment.key, label: `${segment.label} (0-100)`, step: '0.1', min: 0, max: 100 })),
];

function KpiForm({
  memberId,
  period,
  initial,
  onSaved,
  onError,
}: {
  memberId: string;
  period: string;
  initial: KpiValues;
  onSaved: () => Promise<void>;
  onError: (error: unknown) => void;
}) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<keyof KpiValues, string>>(
    () => Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, String(v)])) as Record<keyof KpiValues, string>,
  );
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api(`/api/members/${memberId}/kpis`, 'PUT', { period, ...values });
      setOpen(false);
      await onSaved();
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button type="button" className={primaryButton} onClick={() => setOpen(true)}>
        Registrar KPIs de {monthLabel(period)}
      </button>
    );
  }

  const set = (key: keyof KpiValues, value: string) => setValues((current) => ({ ...current, [key]: value }));

  return (
    <form onSubmit={submit} className="space-y-4 rounded-lg border border-border p-4">
      <h4 className="text-[11px] font-mono uppercase tracking-widest text-accent">KPIs de {monthLabel(period)}</h4>
      <div className="grid grid-cols-2 gap-3">
        {FORM_FIELDS.map((field) => (
          <Field key={field.key} label={field.label}>
            <input
              className={inputClass}
              type="number"
              inputMode="decimal"
              step={field.step}
              min={field.min}
              max={field.max}
              value={values[field.key]}
              onChange={(e) => set(field.key, e.target.value)}
              required
            />
          </Field>
        ))}
      </div>
      <Field label="Notas">
        <textarea className={inputClass} rows={3} maxLength={1000} value={values.notes} onChange={(e) => set('notes', e.target.value)} />
      </Field>
      <div className="flex gap-2">
        <button type="submit" className={primaryButton} disabled={busy}>
          {busy ? 'Guardando...' : 'Guardar KPIs'}
        </button>
        <button type="button" className={secondaryButton} onClick={() => setOpen(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

function History({ records, selected, onSelect }: { records: KpiRecord[]; selected: string; onSelect: (period: string) => void }) {
  if (records.length === 0) return null;
  return (
    <div className="space-y-2">
      <h4 className="text-[11px] font-mono uppercase tracking-widest text-accent">Historial</h4>
      <TableFrame>
        <thead>
          <tr className="border-b border-border">
            <Th>Periodo</Th>
            <Th right>Calificación</Th>
            <Th right>P&L</Th>
            <Th right>Cumplimiento</Th>
            <Th right>Errores + inc.</Th>
          </tr>
        </thead>
        <tbody>
          {records.map((r) => {
            const rate = compliance(r);
            return (
              <tr
                key={r.period}
                onClick={() => onSelect(r.period)}
                className={`cursor-pointer border-b border-border last:border-0 hover:bg-border/30 ${r.period === selected ? 'bg-border/40' : ''}`}
              >
                <Td className="capitalize">{monthLabel(r.period)}</Td>
                <Td right>{totalScore(r)}</Td>
                <Td right>
                  <SignedMoney value={r.pnl} />
                </Td>
                <Td right>{rate === null ? '-' : `${rate}%`}</Td>
                <Td right>{r.errors + r.incidents}</Td>
              </tr>
            );
          })}
        </tbody>
      </TableFrame>
    </div>
  );
}

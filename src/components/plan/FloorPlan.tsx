import type { KeyboardEvent } from 'react';
import { departmentsOf, DEPARTMENTS, stationsOf, zonesOf, type AreaKey, type DepartmentKey, type Zone } from '../../lib/floorplan';
import { REQUEST_BADGE_COLORS, requestBadge, type Member } from '../../lib/kpis';

/** SVG viewBox of the plan. StationPopover uses it to place itself over a station. */
export const PLAN_VIEWBOX = { x: -8, y: -8, width: 356, height: 286 };

const ACTIVE_COLOR = '#22c55e';
const INACTIVE_COLOR = '#94a3b8';
const BLUR_FILTER_ID = 'inactive-station-blur';

type Props = {
  /** Which area's floor plan to draw. */
  area: AreaKey;
  membersByStation: Map<string, Member>;
  selectedStationId: string | null;
  highlighted: DepartmentKey | null;
  onSelect: (stationId: string) => void;
};

export function FloorPlan({ area, membersByStation, selectedStationId, highlighted, onSelect }: Props) {
  const zoneOpacity = (zone: Zone) => {
    const base = zone.baseOpacity ?? 0.45;
    return highlighted === null ? base : highlighted === zone.department ? Math.min(0.85, base * 2) : base / 3;
  };

  function onKey(event: KeyboardEvent, stationId: string) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onSelect(stationId);
  }

  return (
    <svg
      viewBox={`${PLAN_VIEWBOX.x} ${PLAN_VIEWBOX.y} ${PLAN_VIEWBOX.width} ${PLAN_VIEWBOX.height}`}
      className="block w-full h-auto select-none" role="group" aria-label="Plano de planta">
      <defs>
        <BlurFilter />
      </defs>
      <rect x={-6} y={-6} width={352} height={282} rx={4} fill="#0b1120" stroke="#334155" strokeWidth={1} />
      {area === 'operaciones' && <line x1={318} y1={30} x2={346} y2={-2} stroke="#475569" strokeWidth={0.8} />}

      {zonesOf(area).map((zone) => {
        const color = zone.color ?? DEPARTMENTS[zone.department].color;
        return (
          <g key={zone.id}>
            <polygon
              points={zone.points}
              fill={color}
              fillOpacity={zoneOpacity(zone)}
              stroke={color}
              strokeWidth={1}
              className="transition-[fill-opacity] duration-200"
            />
            {zone.label && (
              <text
                x={zone.labelX}
                y={zone.labelY}
                textAnchor={zone.labelAnchor ?? 'middle'}
                transform={zone.labelRotate ? `rotate(${zone.labelRotate} ${zone.labelX} ${zone.labelY})` : undefined}
                fontSize={zone.labelOutside || zone.labelRotate ? 4.2 : 5.4}
                fontWeight={700}
                fill={zone.labelOutside ? color : '#f8fafc'}
                className="pointer-events-none"
              >
                {zone.label}
              </text>
            )}
          </g>
        );
      })}

      {stationsOf(area).map((station) => {
        const member = membersByStation.get(station.id);
        const selected = station.id === selectedStationId;
        const dimmed = highlighted !== null && highlighted !== (member?.departmentKey ?? station.department);
        const badge = requestBadge(member);
        const plural = (badge?.count ?? 0) === 1 ? '' : 's';
        const badgeText = badge
          ? `, ${badge.count} solicitud${plural ? 'es' : ''} ${badge.status === 'pendiente' ? `pendiente${plural}` : 'en proceso'}`
          : '';
        const label = member ? `${station.id}: ${member.name}${badgeText}` : `${station.id}: estación vacía`;
        return (
          <g
            key={station.id}
            role="button"
            tabIndex={0}
            aria-label={label}
            aria-pressed={selected}
            onClick={() => onSelect(station.id)}
            onKeyDown={(event) => onKey(event, station.id)}
            className="group cursor-pointer outline-none"
            opacity={dimmed ? 0.35 : 1}
          >
            <title>{label}</title>
            {/* Transparent hit area so the whole station is clickable, not only the icon strokes. */}
            <circle cx={station.x} cy={station.y} r={10} fill="transparent" />
            {selected && <circle cx={station.x} cy={station.y} r={11.5} fill="none" stroke="#facc15" strokeWidth={1.6} />}
            <circle
              cx={station.x}
              cy={station.y}
              r={11.5}
              fill="none"
              stroke="#facc15"
              strokeWidth={1.2}
              strokeDasharray="2 2"
              className="opacity-0 group-focus-visible:opacity-100"
            />
            <g className="transition-transform origin-center [transform-box:fill-box] group-hover:scale-110">
              {member ? <PcIcon x={station.x} y={station.y} /> : <InactiveDot x={station.x} y={station.y} />}
            </g>
            {badge && <RequestBadge x={station.x + 7} y={station.y - 7} count={badge.count} color={badge.color} />}
          </g>
        );
      })}
    </svg>
  );
}

function BlurFilter({ id = BLUR_FILTER_ID }: { id?: string }) {
  return (
    <filter id={id} x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation={1.6} />
    </filter>
  );
}

/** Desktop computer centered on (x, y), drawn in green for a station with a member. */
function PcIcon({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x - 7} y={y - 6.5} width={14} height={9.5} rx={1.2} fill="#0b1120" stroke={ACTIVE_COLOR} strokeWidth={1.2} />
      <rect x={x - 5.4} y={y - 4.9} width={10.8} height={6.3} rx={0.5} fill={ACTIVE_COLOR} fillOpacity={0.85} />
      <rect x={x - 1.1} y={y + 3} width={2.2} height={2.2} fill={ACTIVE_COLOR} />
      <rect x={x - 4} y={y + 5} width={8} height={1.5} rx={0.7} fill={ACTIVE_COLOR} />
    </g>
  );
}

/** Red notification circle with the number of pending requests. */
function RequestBadge({ x, y, count, color }: { x: number; y: number; count: number; color: string }) {
  // Amber (en proceso) needs dark text for contrast; red keeps white.
  const ink = color === REQUEST_BADGE_COLORS.en_proceso ? '#0b1120' : '#ffffff';
  return (
    <g className="pointer-events-none" aria-hidden>
      <circle cx={x} cy={y} r={4.4} fill={color} stroke="#0b1120" strokeWidth={0.8} />
      <text x={x} y={y + 1.75} textAnchor="middle" fontSize={count > 9 ? 4 : 5} fontWeight={700} fill={ink}>
        {count > 9 ? '9+' : count}
      </text>
    </g>
  );
}

/** Blurred grey circle for an empty station. */
function InactiveDot({ x, y, filterId = BLUR_FILTER_ID }: { x: number; y: number; filterId?: string }) {
  return <circle cx={x} cy={y} r={4.5} fill={INACTIVE_COLOR} fillOpacity={0.7} filter={`url(#${filterId})`} />;
}

function LegendPc({ active }: { active: boolean }) {
  return (
    <svg viewBox="-8 -8 16 16" className="size-4 shrink-0" aria-hidden>
      {active ? (
        <PcIcon x={0} y={0} />
      ) : (
        <>
          <defs>
            <BlurFilter id={`${BLUR_FILTER_ID}-legend`} />
          </defs>
          <InactiveDot x={0} y={0} filterId={`${BLUR_FILTER_ID}-legend`} />
        </>
      )}
    </svg>
  );
}

export function Legend({
  area,
  highlighted,
  onToggle,
}: {
  area: AreaKey;
  highlighted: DepartmentKey | null;
  onToggle: (department: DepartmentKey) => void;
}) {
  return (
    <div className="space-y-3">
      <h3 className="text-[10px] font-mono uppercase tracking-widest text-slate-400">Leyenda del plano de planta</h3>
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2">
        {departmentsOf(area).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => onToggle(key)}
            aria-pressed={highlighted === key}
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-[11px] leading-tight transition-colors ${
              highlighted === key ? 'border-slate-300 bg-slate-700/60 text-white' : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-500'
            }`}
          >
            <span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: DEPARTMENTS[key].color }} />
            {DEPARTMENTS[key].label}
          </button>
        ))}
        <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-[11px] leading-tight text-slate-300">
          <LegendPc active />
          Computadora activa
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-[11px] leading-tight text-slate-300">
          <LegendPc active={false} />
          Estación inactiva
        </div>
      </div>
    </div>
  );
}

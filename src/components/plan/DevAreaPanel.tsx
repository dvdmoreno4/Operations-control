import { CodeXml } from 'lucide-react';
import { cn } from '../../lib/cn';
import { AREAS, DEV_ROW_COLORS, devRowOf, stationsOf } from '../../lib/floorplan';
import { requestBadge, type Member } from '../../lib/kpis';
import { secondaryButton, TableFrame, Td, Th } from '../ui';

type Props = {
  membersByStation: Map<string, Member>;
  selectedStationId: string | null;
  onSelectStation: (stationId: string) => void;
  onEditStation: (stationId: string) => void;
  loading: boolean;
};

/**
 * Side panel of the Desarrollo de software e IA area: occupancy and its 20 workstations. Its KPIs
 * are kept apart from Operaciones and are still to be defined.
 */
export function DevAreaPanel({ membersByStation, selectedStationId, onSelectStation, onEditStation, loading }: Props) {
  const stations = stationsOf('desarrollo');
  const occupied = stations.filter((s) => membersByStation.has(s.id)).length;
  const pending = stations.reduce((sum, s) => sum + (membersByStation.get(s.id)?.pendingRequests ?? 0), 0);

  return (
    <div className="space-y-4">
      <section className="glass rounded-xl p-4 sm:p-5 space-y-4">
        <h3 className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-widest text-accent">
          <CodeXml className="size-3.5" aria-hidden />
          {AREAS.desarrollo.label}
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-border px-3 py-2">
            <div className="text-[10px] font-mono uppercase tracking-wider text-ink/60">Ocupación</div>
            <div className="mt-1 text-sm font-semibold tabular-nums">
              {occupied} / {stations.length}
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-border/60" aria-hidden>
              <div className="h-full rounded-full bg-[#06b6d4]" style={{ width: `${(occupied / stations.length) * 100}%` }} />
            </div>
          </div>
          <div className="rounded-lg border border-border px-3 py-2">
            <div className="text-[10px] font-mono uppercase tracking-wider text-ink/60">Solicitudes pendientes</div>
            <div className={cn('mt-1 text-sm font-semibold tabular-nums', pending > 0 && 'text-danger')}>{pending}</div>
          </div>
        </div>
        <p className="rounded-lg border border-dashed border-border px-3 py-2 text-xs text-ink/60">
          Los KPIs de esta área son independientes de Operaciones y están pendientes de definir. Por ahora puedes asignar trabajadores a los
          puestos y gestionar sus solicitudes.
        </p>
      </section>

      <section className="glass rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[11px] font-mono uppercase tracking-widest text-accent">Puestos de trabajo</h3>
          <ul className="flex flex-wrap gap-3 text-[11px] text-ink/70" aria-label="Color de cada fila">
            {DEV_ROW_COLORS.map((color, i) => (
              <li key={color} className="flex items-center gap-1">
                <span className="size-2.5 rounded-sm" style={{ backgroundColor: color }} />
                Fila {i + 1}
              </li>
            ))}
          </ul>
        </div>
        {loading ? (
          <p className="text-sm text-ink/60">Cargando...</p>
        ) : (
          <TableFrame>
            <thead>
              <tr className="border-b border-border">
                <Th>Puesto</Th>
                <Th>Trabajador</Th>
                <Th>Cargo</Th>
                <Th right>Solic.</Th>
              </tr>
            </thead>
            <tbody>
              {stations.map((s) => {
                const m = membersByStation.get(s.id);
                return (
                  <tr
                    key={s.id}
                    tabIndex={0}
                    aria-current={s.id === selectedStationId || undefined}
                    onClick={() => onSelectStation(s.id)}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' && e.key !== ' ') return;
                      e.preventDefault();
                      onSelectStation(s.id);
                    }}
                    className={cn(
                      'cursor-pointer border-b border-border last:border-0 outline-none hover:bg-border/30 focus-visible:bg-border/40',
                      s.id === selectedStationId && 'bg-border/40',
                    )}
                  >
                    <Td className="whitespace-nowrap font-mono">
                      <span
                        className="mr-1.5 inline-block size-2.5 rounded-sm align-middle"
                        style={{ backgroundColor: DEV_ROW_COLORS[(devRowOf(s.id) ?? 1) - 1] }}
                        title={`Fila ${devRowOf(s.id)}`}
                      />
                      {s.id}
                    </Td>
                    <Td className={cn(!m && 'text-ink/40')}>
                      {m ? (
                        m.name
                      ) : (
                        <button
                          type="button"
                          className={cn(secondaryButton, 'px-2 py-0.5 text-[11px]')}
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditStation(s.id);
                          }}
                        >
                          Asignar
                        </button>
                      )}
                    </Td>
                    <Td className="text-ink/70">{m?.role ?? ''}</Td>
                    <Td right>
                      {(() => {
                        const badge = requestBadge(m);
                        return badge ? (
                          <span className="font-semibold" style={{ color: badge.color }} title={badge.status === 'pendiente' ? 'Pendientes' : 'En proceso'}>
                            {badge.count}
                          </span>
                        ) : (
                          '-'
                        );
                      })()}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </TableFrame>
        )}
      </section>
    </div>
  );
}

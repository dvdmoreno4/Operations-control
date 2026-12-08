// Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { areaOfStation, DEV_ROW_COLORS, devRowOf, departmentsOf, stationsOf, zonesOf } from '../src/lib/floorplan.ts';
import { stationStats, groupStats } from '../src/lib/stats.ts';

const member = (id, stationId) => ({ id, stationId, name: id, role: '', departmentKey: null, pendingRequests: 0, latestScore: null, latestPeriod: null });
const record = (memberId, score) => ({
  memberId,
  period: '2026-11',
  operationsCount: 0,
  volume: 0,
  pnl: 0,
  pnlPct: 0,
  goal: 0,
  achieved: 0,
  errors: 0,
  incidents: 0,
  scoreOperational: score,
  scoreProjects: score,
  scoreScreenTime: score,
  scoreExtra: 0,
  notes: '',
});

test('Desarrollo de software e IA has 20 workstations in 4 rows of 5, apart from Operaciones', () => {
  const dev = stationsOf('desarrollo');
  assert.equal(dev.length, 20);
  assert.deepEqual(dev.map((s) => s.id), Array.from({ length: 20 }, (_, i) => `DEV-${i + 1}`));
  assert.equal(new Set(dev.map((s) => s.y)).size, 4);
  assert.equal(new Set(dev.map((s) => s.x)).size, 5);
  assert.ok(dev.every((s) => s.department === 'desarrollo_ia'));
  assert.equal(stationsOf('operaciones').length, 18);
  assert.equal(areaOfStation('DEV-7'), 'desarrollo');
  assert.equal(areaOfStation('NA-1'), 'operaciones');
  assert.deepEqual(departmentsOf('desarrollo'), ['desarrollo_ia']);
  assert.ok(!departmentsOf('operaciones').includes('desarrollo_ia'));
  assert.ok(zonesOf('desarrollo').length > 0 && zonesOf('desarrollo').every((z) => z.department === 'desarrollo_ia'));
});

test('each Desarrollo row has its own color', () => {
  assert.equal(new Set(DEV_ROW_COLORS).size, 4);
  assert.equal(devRowOf('DEV-1'), 1);
  assert.equal(devRowOf('DEV-5'), 1);
  assert.equal(devRowOf('DEV-6'), 2);
  assert.equal(devRowOf('DEV-20'), 4);
  assert.equal(devRowOf('NA-1'), null);
  const bands = zonesOf('desarrollo').filter((z) => z.id.startsWith('dev-row-'));
  assert.deepEqual(bands.map((z) => z.color), DEV_ROW_COLORS);
});

test('Operaciones KPIs never include Desarrollo members', () => {
  const members = [member('trader', 'NA-1'), member('dev', 'DEV-1')];
  const records = [record('trader', 60), record('dev', 100)];
  const ops = stationStats(members, records);
  assert.ok(ops.every((s) => s.station.area === 'operaciones'));
  assert.equal(groupStats(ops).occupied, 1);
  assert.equal(groupStats(ops).avgScore, 60);
  const dev = stationStats(members, records, 'desarrollo');
  assert.equal(dev.length, 20);
  assert.equal(groupStats(dev).occupied, 1);
});

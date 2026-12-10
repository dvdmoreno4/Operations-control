// Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { centralScore, computedScore, evaluationFromRow, recordFromRow, totalScore } from '../src/lib/kpis.ts';
import { buildReport } from '../src/lib/reportData.ts';
import { aggregateByMember } from '../src/lib/stats.ts';

const base = { scoreOperational: 70, scoreProjects: 70, scoreScreenTime: 70, scoreExtra: 0 };
const month = (memberId, period) => ({
  memberId,
  period,
  operationsCount: 0,
  volume: 0,
  pnl: 0,
  pnlPct: 0,
  goal: 0,
  achieved: 0,
  errors: 0,
  incidents: 0,
  ...base,
  notes: '',
});

test('monthly records never carry the administrator evaluation', () => {
  // Even with the old migration-013 columns filled, a month keeps its three components.
  const record = recordFromRow({ period: '2026-11-01', score_operational: 70, score_projects: 70, score_screen_time: 70, score_discretionary: '10' });
  assert.equal(record.scoreDiscretionary, undefined);
  assert.equal(centralScore(record), 70);
  assert.equal(totalScore(record), 70);
});

test('the general semester KPI averages the computed KPI with the admin evaluation', () => {
  const months = [month('m', '2026-07'), month('m', '2026-08')];
  const [without] = aggregateByMember(months);
  assert.equal(without.scoreDiscretionary, null);
  assert.equal(totalScore(without), 70);

  const [withIt] = aggregateByMember(months, [{ memberId: 'm', semester: '2026-H2', score: 90, note: '' }]);
  assert.equal(withIt.scoreDiscretionary, 90);
  assert.equal(computedScore(withIt), 70);
  assert.equal(totalScore(withIt), 80);
  // Bonuses go into the computed KPI before the average: (78 + 90) / 2.
  assert.equal(totalScore({ ...withIt, scoreExtra: 3, scoreCollab: 5 }), 84);
});

test('an evaluation only applies to its own member', () => {
  const [one, two] = aggregateByMember([month('a', '2026-07'), month('b', '2026-07')], [{ memberId: 'a', semester: '2026-H2', score: 0, note: '' }]);
  assert.equal(one.scoreDiscretionary, 0);
  assert.equal(totalScore(one), 35);
  assert.equal(two.scoreDiscretionary, null);
});

test('evaluation rows map numeric strings', () => {
  assert.deepEqual(evaluationFromRow({ member_id: 'm', semester: '2026-H1', score: '85.50', note: null }), {
    memberId: 'm',
    semester: '2026-H1',
    score: 85.5,
    note: '',
  });
});

test('reports use the evaluation for the semester, never for a month', () => {
  const member = { id: 'm', stationId: 'NA-1', name: 'Ana', role: '', departmentKey: null, pendingRequests: 0, latestScore: null, latestPeriod: null };
  const records = [month('m', '2026-07')];
  const evaluations = [{ memberId: 'm', semester: '2026-H2', score: 90, note: '' }];
  assert.equal(buildReport([member], records, '2026-H2', () => true, evaluations).people[0].total, 80);
  assert.equal(buildReport([member], records, '2026-07', () => true, evaluations).people[0].total, 70);
});

test('each KPI shows its share of the general KPI', async () => {
  const { kpiShares, sharePercent } = await import('../src/lib/kpis.ts');
  assert.deepEqual(kpiShares(false), { scoreOperational: 0.5, scoreProjects: 0.45, scoreScreenTime: 0.05, evaluation: 0 });
  assert.deepEqual(kpiShares(true), { scoreOperational: 0.25, scoreProjects: 0.225, scoreScreenTime: 0.025, evaluation: 0.5 });
  // Shares add up to the whole KPI.
  for (const evaluated of [false, true]) {
    const s = kpiShares(evaluated);
    assert.equal(Math.round((s.scoreOperational + s.scoreProjects + s.scoreScreenTime + s.evaluation) * 1000) / 1000, 1);
  }
  assert.equal(sharePercent(0.5), '50 %');
  assert.equal(sharePercent(0.45), '45 %');
  assert.equal(sharePercent(0.05), '5 %');
  assert.equal(sharePercent(0.225), '22,5 %');
});

test('Operaciones weights: operativa 50%, proyectos 45%, pantalla 5%', () => {
  assert.equal(centralScore({ scoreOperational: 100, scoreProjects: 0, scoreScreenTime: 0 }), 50);
  assert.equal(centralScore({ scoreOperational: 0, scoreProjects: 100, scoreScreenTime: 0 }), 45);
  assert.equal(centralScore({ scoreOperational: 0, scoreProjects: 0, scoreScreenTime: 100 }), 5);
  assert.equal(centralScore({ scoreOperational: 80, scoreProjects: 60, scoreScreenTime: 40 }), 69);
});

// Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { centralScore, evaluationFromRow, recordFromRow, segmentWeight, totalScore } from '../src/lib/kpis.ts';
import { buildReport } from '../src/lib/reportData.ts';
import { aggregateByMember } from '../src/lib/stats.ts';

const base = { scoreOperational: 80, scoreProjects: 60, scoreScreenTime: 70, scoreExtra: 0 };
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
  const record = recordFromRow({ period: '2026-11-01', score_operational: 80, score_projects: 60, score_screen_time: 70, score_discretionary: '10' });
  assert.equal(record.scoreDiscretionary, undefined);
  assert.equal(centralScore(record), 70);
  assert.equal(segmentWeight(record), 1 / 3);
});

test('the semester evaluation is a fourth component at 25% of the semester KPI', () => {
  const months = [month('m', '2026-07'), month('m', '2026-08')];
  const [without] = aggregateByMember(months);
  assert.equal(without.scoreDiscretionary, null);
  assert.equal(totalScore(without), 70);

  const [withIt] = aggregateByMember(months, [{ memberId: 'm', semester: '2026-H2', score: 90, note: '' }]);
  assert.equal(withIt.scoreDiscretionary, 90);
  assert.equal(segmentWeight(withIt), 1 / 4);
  assert.equal(totalScore(withIt), 75);
  // Bonuses stay on top of the semester central KPI.
  assert.equal(totalScore({ ...withIt, scoreExtra: 3, scoreCollab: 5 }), 83);
});

test('an evaluation only applies to its own member', () => {
  const [one, two] = aggregateByMember([month('a', '2026-07'), month('b', '2026-07')], [{ memberId: 'a', semester: '2026-H2', score: 0, note: '' }]);
  assert.equal(one.scoreDiscretionary, 0);
  assert.equal(totalScore(one), 52.5);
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
  assert.equal(buildReport([member], records, '2026-H2', () => true, evaluations).people[0].total, 75);
  assert.equal(buildReport([member], records, '2026-07', () => true, evaluations).people[0].total, 70);
});

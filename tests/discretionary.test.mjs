// Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { centralScore, recordFromRow, segmentWeight, totalScore } from '../src/lib/kpis.ts';
import { aggregateByMember } from '../src/lib/stats.ts';

const base = { scoreOperational: 80, scoreProjects: 60, scoreScreenTime: 70, scoreExtra: 0 };

test('without an admin evaluation the central KPI averages the three measured components', () => {
  assert.equal(centralScore(base), 70);
  assert.equal(centralScore({ ...base, scoreDiscretionary: null }), 70);
  assert.equal(segmentWeight({ scoreDiscretionary: null }), 1 / 3);
});

test('the admin evaluation is a fourth component at 25%', () => {
  assert.equal(centralScore({ ...base, scoreDiscretionary: 90 }), 75);
  assert.equal(centralScore({ ...base, scoreDiscretionary: 0 }), 52.5);
  assert.equal(segmentWeight({ scoreDiscretionary: 0 }), 1 / 4);
  // Bonuses still go on top of the central KPI, capped at 100.
  assert.equal(totalScore({ ...base, scoreDiscretionary: 90, scoreExtra: 3, scoreCollab: 5 }), 83);
});

test('rows map the discretionary score, null when not evaluated', () => {
  assert.equal(recordFromRow({ period: '2026-11-01', score_discretionary: '85.50', discretionary_note: 'Bien' }).scoreDiscretionary, 85.5);
  assert.equal(recordFromRow({ period: '2026-11-01', score_discretionary: null }).scoreDiscretionary, null);
  assert.equal(recordFromRow({ period: '2026-11-01' }).scoreDiscretionary, null);
});

test('the semester averages only the evaluated months', () => {
  const month = (period, scoreDiscretionary) => ({
    memberId: 'm',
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
    scoreDiscretionary,
  });
  const [one] = aggregateByMember([month('2026-07', 80), month('2026-08', null), month('2026-09', 100)]);
  assert.equal(one.scoreDiscretionary, 90);
  const [none] = aggregateByMember([month('2026-07', null)]);
  assert.equal(none.scoreDiscretionary, null);
});

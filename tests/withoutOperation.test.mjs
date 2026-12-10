// Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeDepartment, departmentOptions, encodeDepartment } from '../src/lib/departmentOptions.ts';
import { centralScore, computedScore, extraOf, KPI_PROFILES, memberProfile, segmentValue } from '../src/lib/kpis.ts';
import { recommendationScore } from '../src/lib/recommendations.ts';
import { averageSegments } from '../src/lib/stats.ts';

const member = (departmentKey, withoutOperation, stationId = 'NA-1') => ({ departmentKey, stationId, withoutOperation });

test('profile weights add up to 100%', () => {
  for (const profile of Object.values(KPI_PROFILES)) {
    assert.equal(Math.round(profile.segments.reduce((sum, s) => sum + s.weight, 0) * 1000) / 1000, 1);
  }
});

test('each member gets the profile of their department and flag', () => {
  assert.equal(memberProfile(member('operadores_externos', false)), 'operativo');
  assert.equal(memberProfile(member('operadores_externos', true)), 'externos_sin_operacion');
  assert.equal(memberProfile(member('materias_primas', true)), 'sin_operacion');
  assert.equal(memberProfile(member(null, true)), 'sin_operacion');
  assert.equal(memberProfile(undefined), 'operativo');
});

test('Operadores externos sin operación: comercial 45, proyectos 35, recomendaciones 15, pantalla 5', () => {
  const base = { scoreOperational: 90, scoreProjects: 0, scoreScreenTime: 0, scoreRecommendations: 0, commercialDone: 0, profile: 'externos_sin_operacion' };
  // Trading results do not count for this profile.
  assert.equal(centralScore(base), 0);
  assert.equal(centralScore({ ...base, commercialDone: 10 }), 45);
  assert.equal(centralScore({ ...base, commercialDone: 25 }), 45);
  assert.equal(segmentValue({ ...base, commercialDone: 7 }, 'scoreCommercial'), 70);
  assert.equal(centralScore({ ...base, scoreProjects: 100 }), 35);
  assert.equal(centralScore({ ...base, scoreRecommendations: 100 }), 15);
  assert.equal(centralScore({ ...base, scoreScreenTime: 100 }), 5);
});

test('for that profile colaboración comercial stops being an extraordinary bonus', () => {
  // 4 comerciales (+4) and 1 proyecto adicional (+1) were stored as a +5 adjustment.
  const values = { scoreOperational: 0, scoreProjects: 0, scoreScreenTime: 0, scoreExtra: 5, commercialDone: 4 };
  assert.equal(extraOf({ ...values, profile: 'operativo' }), 5);
  assert.equal(extraOf({ ...values, profile: 'sin_operacion' }), 5);
  assert.equal(extraOf({ ...values, profile: 'externos_sin_operacion' }), 1);
  // 4 comerciales = 40 x 45% = 18, plus the remaining +1.
  assert.equal(computedScore({ ...values, profile: 'externos_sin_operacion' }), 19);
});

test('other departments sin operación: proyectos 60, recomendaciones 35, pantalla 5', () => {
  const base = { scoreOperational: 100, scoreProjects: 0, scoreScreenTime: 0, scoreRecommendations: 0, profile: 'sin_operacion' };
  assert.equal(centralScore(base), 0);
  assert.equal(centralScore({ ...base, scoreProjects: 100 }), 60);
  assert.equal(centralScore({ ...base, scoreRecommendations: 100 }), 35);
  assert.equal(centralScore({ ...base, scoreScreenTime: 100 }), 5);
});

test('recommendations score: the 15% goal is annual, measured on the year to date', () => {
  const rec = (period, returnPct) => ({ period, returnPct });
  // By June 7.5% is due: 3% + 4.5% (each month's average) is exactly on pace.
  const june = recommendationScore([rec('2026-02', 2), rec('2026-02', 4), rec('2026-05', 4.5), rec('2026-06', null)], '2026-06');
  assert.deepEqual({ ...june }, { score: 100, averageReturn: null, ytdReturn: 7.5, dueGoalPct: 7.5, withResult: 0, total: 1, yearWithResult: 3 });
  // Half of the due goal gives 50; months of another year never count.
  assert.equal(recommendationScore([rec('2026-03', 3.75), rec('2025-12', 30)], '2026-06').score, 50);
  // January: 1.25% due. December: the whole 15%.
  assert.equal(recommendationScore([rec('2026-01', 1.25)], '2026-01').dueGoalPct, 1.25);
  assert.equal(recommendationScore([rec('2026-01', 1.25)], '2026-01').score, 100);
  assert.equal(recommendationScore([rec('2026-01', 7.5)], '2026-12').score, 50);
  // Later months do not count towards an earlier one.
  assert.equal(recommendationScore([rec('2026-08', 20)], '2026-06').score, 0);
  assert.equal(recommendationScore([rec('2026-06', -4)], '2026-06').score, 0);
  assert.equal(recommendationScore([rec('2026-06', null)], '2026-06').score, 0);
});

test('the department selector offers each Operaciones department and its sin operación variant', () => {
  const ops = departmentOptions('operaciones');
  assert.equal(ops.length, 12);
  assert.ok(ops.some((o) => o.label === 'Operadores externos sin operación'));
  assert.ok(ops.some((o) => o.label === 'Departamento de Materias primas y coberturas sin operación'));
  assert.equal(departmentOptions('desarrollo').length, 1);
  const choice = { departmentKey: 'materias_primas', withoutOperation: true };
  assert.deepEqual(decodeDepartment(encodeDepartment(choice)), choice);
  assert.deepEqual(decodeDepartment('ia_cfd'), { departmentKey: 'ia_cfd', withoutOperation: false });
});

test('component averages only count the members whose profile uses them', () => {
  const trader = { scoreOperational: 80, scoreProjects: 40, scoreScreenTime: 100, profile: 'operativo' };
  const without = { scoreOperational: 0, scoreProjects: 60, scoreScreenTime: 50, scoreRecommendations: 70, profile: 'sin_operacion' };
  const avg = averageSegments([trader, without]);
  assert.equal(avg.scoreOperational, 80);
  assert.equal(avg.scoreProjects, 50);
  assert.equal(avg.scoreRecommendations, 70);
  assert.equal(avg.scoreCommercial, undefined);
});

test('operational KPI of members who trade: reports 85%, recommendations performance 15%', async () => {
  const { combineOperational } = await import('../src/lib/recommendations.ts');
  const { recommendationsPart } = await import('../src/lib/ib/score.ts');
  assert.equal(combineOperational([80, 90], 100), 87.3);
  // Without recommendations with a result, the reports are the whole operational KPI.
  assert.equal(combineOperational([80, 90], null), 85);
  assert.equal(combineOperational([], 40), 40);
  assert.equal(combineOperational([], null), null);
  // The broker report leaves the recommendations part empty, so its own score uses the other three.
  const part = recommendationsPart();
  assert.equal(part.key, 'recomendaciones');
  assert.equal(part.label, 'Rendimiento por recomendaciones');
  assert.equal(part.weight, 0.15);
  assert.equal(part.score, null);
});

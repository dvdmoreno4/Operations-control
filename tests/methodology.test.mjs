// Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { methodologyProgress, missingFields, sanitizeMethodology, STAGES } from '../src/lib/methodology.ts';

const stage = (key) => STAGES.find((s) => s.key === key);
const done = (...keys) => ({ approach: 'mixta', stages: Object.fromEntries(keys.map((k) => [k, { values: {}, done: true }])) });

test('proposal stages take the project to 16, 33 and 49%', () => {
  assert.equal(methodologyProgress('propuesta', { approach: 'mixta', stages: {} }), 0);
  assert.equal(methodologyProgress('propuesta', done('idea')), 16);
  assert.equal(methodologyProgress('propuesta', done('idea', 'marco')), 33);
  assert.equal(methodologyProgress('propuesta', done('idea', 'marco', 'diseno')), 49);
});

test('accepted projects go from 50% to 74% with the data and analysis stages; milestones fix 75 and 100', () => {
  assert.equal(methodologyProgress('aceptado', done('idea', 'marco', 'diseno')), 50);
  assert.equal(methodologyProgress('aceptado', done('idea', 'marco', 'diseno', 'muestra')), 62);
  assert.equal(methodologyProgress('aceptado', done('idea', 'marco', 'diseno', 'muestra', 'analisis')), 74);
  assert.equal(methodologyProgress('produccion', done()), 75);
  assert.equal(methodologyProgress('culminado', done()), 100);
});

test('projects that never used the methodology keep their manual progress', () => {
  assert.equal(methodologyProgress('propuesta', { approach: null, stages: {} }, 30), 30);
  assert.equal(methodologyProgress('propuesta', undefined, 12), 12);
});

test('a stage needs its required fields (and the approach for the first one)', () => {
  assert.deepEqual(missingFields(stage('marco'), { values: { antecedentes: 'x', conceptos: 'y' }, done: false }, 'mixta'), ['Teorías']);
  assert.ok(missingFields(stage('idea'), undefined, null).includes('Enfoque de la investigación'));
  // Hypothesis is optional.
  assert.deepEqual(missingFields(stage('diseno'), { values: { alcance: 'Descriptivo', diseno: 'Descriptivo' }, done: false }, 'cuantitativa'), []);
});

test('sanitize keeps only known stages, fields and options', () => {
  const m = sanitizeMethodology({
    approach: 'otra',
    stages: {
      diseno: { values: { alcance: 'Inventado', diseno: 'Experimental', extra: 'x' }, done: true },
      muestra: { values: { instrumentos: ['Encuestas', 'Telepatía'] } },
      fantasma: { values: {}, done: true },
    },
  });
  assert.equal(m.approach, null);
  assert.deepEqual(m.stages.diseno, { values: { diseno: 'Experimental' }, done: true });
  assert.deepEqual(m.stages.muestra, { values: { instrumentos: ['Encuestas'] }, done: false });
  assert.equal(m.stages.fantasma, undefined);
});

// Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { REQUEST_BADGE_COLORS, requestBadge } from '../src/lib/kpis.ts';

test('pending requests keep the plan badge red', () => {
  const badge = requestBadge({ pendingRequests: 2, inProgressRequests: 1 });
  assert.deepEqual(badge, { status: 'pendiente', count: 2, color: REQUEST_BADGE_COLORS.pendiente });
});

test('once nothing is pending, in-progress requests turn the badge amber', () => {
  const badge = requestBadge({ pendingRequests: 0, inProgressRequests: 3 });
  assert.deepEqual(badge, { status: 'en_proceso', count: 3, color: REQUEST_BADGE_COLORS.en_proceso });
});

test('no open requests, no badge', () => {
  assert.equal(requestBadge({ pendingRequests: 0, inProgressRequests: 0 }), null);
  assert.equal(requestBadge({ pendingRequests: 0 }), null);
  assert.equal(requestBadge(undefined), null);
});

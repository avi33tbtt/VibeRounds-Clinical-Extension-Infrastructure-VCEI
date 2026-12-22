import test from 'node:test';
import assert from 'node:assert';
import { REGISTRY } from '../app/analytics-registry.js';

test('the registry pins the app commits it was read from', () => {
  for (const app of [REGISTRY.case, REGISTRY.cohort]) assert.match(app.commit, /^[0-9a-f]{40}$/);
  const ids = REGISTRY.case.analytics.map(a => a.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ['case-snapshot', 'problem-list', 'lab-trends']) assert.ok(ids.includes(id), id);
  assert.ok(REGISTRY.cohort.analytics.includes('control'));
});

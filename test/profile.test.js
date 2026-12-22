import test from 'node:test';
import assert from 'node:assert';
import { importFiles } from '../app/import.js';
import { profile } from '../app/profile.js';
import { fixtures } from './helpers.js';

test('counts match the synthetic fixture', async () => {
  const p = profile((await importFiles(fixtures())).resources);
  assert.equal(p.patients, 3);
  assert.equal(p.records, 14);
  const row = code => p.rows.find(r => (r.code || r.display) === code);
  const pick = r => [r.count, r.patients, r.units, r.text, r.latest, r.mapped];
  assert.deepStrictEqual(pick(row('4548-4')), [3, 2, { '%': 2, 'mmol/mol': 1 }, 0, '2026-03-10', true]);
  assert.deepStrictEqual(pick(row('29463-7')), [1, 1, { kg: 1 }, 0, '2026-03-10', true]);
  assert.deepStrictEqual(pick(row('72166-2')), [1, 1, {}, 1, '2026-03-10', true]);
  assert.deepStrictEqual(pick(row('GLU-F')), [1, 1, { 'mg/dL': 1 }, 0, '2026-02-01', false]);
  assert.deepStrictEqual(pick(row('sugar after food')), [1, 1, {}, 1, '', false]);
  assert.equal(row('44054006').count, 2);
  assert.equal(row('38341003').count, 1);
  assert.equal(row('6809').count, 1);
  assert.equal(p.rows.length, 8);
});

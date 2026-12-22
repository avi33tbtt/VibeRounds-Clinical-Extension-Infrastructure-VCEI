import test from 'node:test';
import assert from 'node:assert';
import { compile, withIds } from '../app/questionnaire.js';
import { trendItems, trendPoints } from '../app/chart.js';
import { importFiles } from '../app/import.js';
import { validateFhir } from '../src/fhir.js';
import { fixtures } from './helpers.js';

const item = (chart, unit = '%') => ({ text: 'HbA1c', type: 'decimal', unit, system: 'http://loinc.org', code: '4548-4', chart });
const q = compile(withIds({ title: 'T', groups: [{ title: 'G', items: [item('trend'), item('none')] }] }));

test('the chart setting is kept in a valid Questionnaire', () => {
  assert.deepStrictEqual(trendItems(q.item).map(i => i.linkId), ['q1']);
  assert.deepStrictEqual(validateFhir(q), []);
});
test('trend points are dated, ordered and in the form unit', async () => {
  const { resources } = await importFiles(fixtures());
  assert.deepStrictEqual(trendPoints(trendItems(q.item)[0], resources, 'p1').points, [{ date: '2025-01-10', value: 9.4 }, { date: '2026-03-10', value: 8.1 }]);
  assert.deepStrictEqual(trendPoints(trendItems(q.item)[0], resources, 'p2'), { points: [], left: 1, unit: '%' });
});

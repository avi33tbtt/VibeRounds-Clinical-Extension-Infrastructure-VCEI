import test from 'node:test';
import assert from 'node:assert';
import { importFiles } from '../app/import.js';
import { compile, withIds } from '../app/questionnaire.js';
import { prefill } from '../app/prefill.js';
import { fixtures } from './helpers.js';

const loinc = 'http://loinc.org';
const form = compile(withIds({ title: 'F', groups: [{ title: 'G', items: [
  { text: 'HbA1c', type: 'decimal', unit: '%', system: loinc, code: '4548-4' },
  { text: 'Weight', type: 'decimal', unit: 'kg', system: loinc, code: '29463-7' },
  { text: 'Smoking', type: 'string', system: loinc, code: '72166-2' },
  { text: 'Height', type: 'decimal', unit: 'cm', system: loinc, code: '8302-2' },
  { text: 'Note', type: 'string' }] }] }));
const run = async patient => prefill(form, (await importFiles(fixtures())).resources, patient).map(r => r.filled ? r.value : r.why);

test('filled and empty fields match the fixture', async () => {
  assert.deepStrictEqual(await run('p1'), [8.1, 80, 'no data', 'no data', 'question has no code']);
  assert.deepStrictEqual(await run('p2'), ['unit differs (mmol/mol, form uses %)', 'no data', 'no data', 'no data', 'question has no code']);
  assert.deepStrictEqual(await run('p3'), ['no data', 'no data', 'Never smoker', 'no data', 'question has no code']);
});

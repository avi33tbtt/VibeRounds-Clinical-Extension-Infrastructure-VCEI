import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { deidentify } from '../app/deidentify.js';
import { parseFile } from '../app/import.js';

test('no identifier survives, including those in free text', () => {
  const { resources } = parseFile('identified.json', readFileSync('test/fixtures/identified.json', 'utf8'));
  const { bundle, dropped } = deidentify(resources, 'MRN-778812', new Date('2026-12-23'));
  const text = JSON.stringify(bundle);
  for (const secret of ['MRN', '778812', 'Asha', 'Testperson', '9800000000', 'Sample', 'Exampletown', '1961', '03-14', '07-09', '05-02', 'display', 'text', 'note', 'reference'])
    assert.ok(!text.includes(secret), secret);
  assert.match(text, /44054006.*4548-4.*8\.1/);
  assert.match(text, /60-69/);
  assert.equal(dropped, 1);
});

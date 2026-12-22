import test from 'node:test';
import assert from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';
import { importFiles, parseFile, parseCsv, MAX_BYTES } from '../app/import.js';

const file = (name, text) => ({ name, size: Buffer.byteLength(text), text: async () => text });
const dir = new URL('./fixtures/synthetic/', import.meta.url);
export const fixtures = () => readdirSync(dir).map(n => file(n, readFileSync(new URL(n, dir), 'utf8')));

test('good files load', async () => {
  const { resources, report } = await importFiles(fixtures());
  assert.ok(report.every(f => f.ok && !f.skipped));
  assert.equal(resources.length, 14);
  const bundle = JSON.stringify({ resourceType: 'Bundle', entry: [{ resource: { resourceType: 'Patient', id: 'a' } }] });
  assert.equal(parseFile('b.json', bundle).resources.length, 1);
  assert.deepStrictEqual(parseCsv('a,b\r\n"x,""y""","1\n2"\r\n')[1], ['x,"y"', '1\n2']);
});
test('bad files report why', async () => {
  const bad = [['a.txt', 'x', /Unsupported/], ['a.json', '{', /valid JSON/], ['a.json', ' ', /empty/], ['other.csv', 'a\n1', /Synthea/],
    ['patients.csv', 'NAME\nx', /Missing column/], ['patients.csv', 'ID\n"x', /quoted/], ['a.ndjson', '[1]', /not a FHIR/]];
  for (const [name, text, why] of bad) assert.match((await importFiles([file(name, text)])).report[0].problems[0], why, name);
  assert.equal(parseFile('a.ndjson', '{"resourceType":"Patient"}\nnope').skipped, 1);
});
test('size limit', async () => {
  await assert.rejects(importFiles([{ name: 'a.json', size: MAX_BYTES + 1, text: () => assert.fail('read') }]), /limit/);
  const line = 'p1,2026-01-01,4548-4,8.1,%\n';
  const big = 'PATIENT,DATE,CODE,VALUE,UNITS\n' + line.repeat(Math.floor((MAX_BYTES - 100) / line.length));
  const start = Date.now();
  const { report } = await importFiles([file('observations.csv', big)]);
  assert.ok(report[0].ok);
  console.log(`# ${report[0].count} rows in ${Date.now() - start} ms`);
});

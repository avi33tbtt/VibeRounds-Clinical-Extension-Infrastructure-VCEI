import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { checkPackage, checkLinks } from '../src/package.js';
import { buildPackage } from '../app/package-build.js';

const dir = 'packages/dm2-monitoring';
const manifest = JSON.parse(readFileSync(`${dir}/manifest.json`));
const read = path => readFileSync(`${dir}/${path}`);

test('the DM2 package links its case and cohort analytics', () => {
  assert.deepStrictEqual(manifest.links, { case: { pathway: 'vcei-dm2', profile: 'vcei-dm2' }, cohort: { module: 'vcei-dm2' } });
  assert.deepStrictEqual(checkPackage(dir), []);
});
test('broken links are reported', () => {
  for (const links of [{ case: { pathway: 'other', profile: 'vcei-dm2' } }, { cohort: { module: 'other' } }]) assert.ok(checkLinks({ ...manifest, links }, read).length);
  assert.ok(checkLinks({ ...manifest, files: manifest.files.filter(f => f.role !== 'cohort') }, read).length);
  assert.ok(checkPackage(dir, { ...manifest, links: { other: {} } }).length);
});
test('the author chooses the connected parts and is told what is left out', async () => {
  const q = JSON.parse(read('questionnaire.json')), options = { key: 'vcei-dm2', title: 'Type 2 diabetes', snomed: '44054006', icd10: 'E11' };
  const some = await buildPackage({ id: 'x', questionnaire: q, options, connected: { case: ['lab-trends'], cohort: false } });
  const pathway = JSON.parse(some.files.find(f => f[0] === 'case/pathway.json')[1]);
  assert.deepStrictEqual(pathway.steps.map(s => s.analytic), ['vcei-dm2-review', 'lab-trends']);
  assert.deepStrictEqual(pathway.layout.map(l => l.step), [0, 1]);
  assert.deepStrictEqual(Object.keys(some.manifest.links), ['case']);
  assert.ok(!some.notes.some(n => /Case analytics leave out/.test(n)));
  assert.ok(JSON.parse(some.files.find(f => f[0] === 'case/profile.json')[1]).analytic.labs.some(l => l.unit === 'mm[Hg]'));
  assert.equal((await buildPackage({ id: 'x', questionnaire: q, options, connected: { case: false, cohort: false } })).manifest.links, undefined);
});

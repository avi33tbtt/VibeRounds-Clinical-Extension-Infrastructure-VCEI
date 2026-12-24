import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { checkPackage, checkLinks } from '../src/package.js';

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

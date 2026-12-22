import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { checkPackage } from '../src/package.js';

const m = JSON.parse(readFileSync('schema/examples/manifest.json'));
test('sample manifest validates', () => assert.deepStrictEqual(checkPackage('schema/examples', m), []));
test('bad manifests are rejected', () => {
  const f = m.files[0];
  for (const bad of [{ ...m, status: 'published' }, { ...m, files: [{ ...f, path: '../x' }] }, { ...m, files: [{ ...f, bytes: 1 }] }])
    assert.ok(checkPackage('schema/examples', bad).length);
});

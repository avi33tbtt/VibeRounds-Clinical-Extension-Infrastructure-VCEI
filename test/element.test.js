import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { validate } from '../src/validate.js';

const good = JSON.parse(readFileSync('schema/examples/element.json'));
test('example element passes', () => assert.ok(validate('element', good).ok));
test('broken elements fail', () => {
  const { code, ...noCode } = good;
  for (const bad of [noCode, { ...good, importance: 'high' }, { ...good, extra: 1 }]) assert.ok(!validate('element', bad).ok);
});

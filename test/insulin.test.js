import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { checkPackage } from '../src/package.js';
import { validateFhir } from '../src/fhir.js';
import { prefill } from '../app/prefill.js';

const dir = 'packages/insulin-order-set';
const text = readFileSync(`${dir}/questionnaire.json`, 'utf8');
const q = JSON.parse(text);

test('the insulin template is a valid draft package', () => {
  assert.deepStrictEqual(validateFhir(q), []);
  assert.deepStrictEqual(checkPackage(dir), []);
  assert.equal(q.status, 'draft');
});
test('no dose is filled or calculated', () => {
  assert.doesNotMatch(text, /"initial|"answerOption|"code": \[|Expression|"value(Decimal|Integer|Quantity)"/);
  assert.ok(prefill(q, [], 'p1').every(r => !r.filled));
});

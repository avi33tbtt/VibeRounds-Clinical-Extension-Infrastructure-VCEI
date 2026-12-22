import test from 'node:test';
import assert from 'node:assert';
import { compile, withIds, FORM, TYPES } from '../app/questionnaire.js';
import { check } from '../app/schema.js';
import { validateFhir } from '../src/fhir.js';

const spec = { title: 'T', groups: [{ title: 'G', items: TYPES.map(type => ({ text: type, type, unit: 'kg', system: 'http://loinc.org', code: '29463-7', options: ['a'] })) }] };
test('every item type compiles to valid FHIR', () => {
  assert.deepStrictEqual(check(FORM, spec), []);
  assert.deepStrictEqual(validateFhir(compile(withIds(spec))), []);
});
test('messy edits still give a valid Questionnaire', () => {
  const messy = withIds({ title: ' ', groups: [{ title: '', items: [{ text: '', type: 'choice', options: [] }] }, { title: 'empty', items: [] }] });
  assert.deepStrictEqual(validateFhir(compile(messy)), []);
});

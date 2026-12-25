import test from 'node:test';
import assert from 'node:assert/strict';

// Minimal browser stand-ins: stored keys are enumerable, as in sessionStorage.
globalThis.sessionStorage = Object.defineProperties({}, {
  getItem: { value(k) { return this[k] ?? null; } },
  setItem: { value(k, v) { Object.defineProperty(this, k, { value: String(v), enumerable: true, configurable: true, writable: true }); } },
  removeItem: { value(k) { delete this[k]; } }
});
globalThis.document = { addEventListener() {} };
const { set } = await import('../app/store.js');
const { getRules, setRules, getConflicts, setConflicts, openForm, currentForm, dropDraftedForms } = await import('../app/form-rules.js');
const { draftPackage } = await import('../app/download.js');
const { draftEmrForm } = await import('../app/download-emr.js');
const { compile, withIds } = await import('../app/questionnaire.js');

const form = title => compile(withIds({ title, groups: [{ title: 'Labs', items: [{ text: 'HbA1c', type: 'decimal', unit: '%', system: 'http://loinc.org', code: '4548-4' }] }] }));
const rule = (id, value) => ({ id, title: id, code: { system: 'http://loinc.org', code: '4548-4' }, unit: '%', op: '>', value, level: 'info', message: id });

test('package and EMR export use only the open form’s rules', async () => {
  set('context', { confirmed: true, title: 'Type 2 diabetes', synonyms: [], assumptions: [], codes: [{ system: 'http://snomed.info/sct', code: '44054006', display: 'T2DM' }] });
  setRules([rule('loose', 1)]); // written before any form exists
  openForm('form.emr.A', form('A'), 'A'); setRules([rule('only-a', 7)]); setConflicts(1);
  openForm('form.emr.B', form('B'), 'B');
  assert.deepEqual(getRules(), []);
  assert.equal(getConflicts(), 0);
  assert.ok(!(await draftPackage()).files.some(f => f[0] === 'rules.json'));
  setRules([rule('only-b', 8)]);
  const text = JSON.stringify([(await draftPackage()).files, draftEmrForm().form]);
  assert.match(text, /only-b/);
  assert.doesNotMatch(text, /only-a|loose/);
  openForm('form.emr.A', form('A'), 'A');
  assert.deepEqual(getRules().map(r => r.id), ['only-a']);
  await assert.rejects(draftPackage(), /conflicting targets/);
});

test('a context change drops drafted forms with their rules', () => {
  setRules([rule('merged', 9)], 'merged.A + B');
  dropDraftedForms();
  assert.equal(currentForm(), '');
  assert.deepEqual(getRules('form.emr.A'), []);
  assert.deepEqual(getRules('form.emr.B'), []);
  assert.deepEqual(getRules('merged.A + B').map(r => r.id), ['merged']);
});

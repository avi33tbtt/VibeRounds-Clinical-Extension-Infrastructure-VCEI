import test from 'node:test';
import assert from 'node:assert';
import { draftFromForm } from '../app/form-analytics.js';

const context = { title: 'Hypertension', codes: [{ system: 'http://snomed.info/sct', code: '38341003' }] };
const spec = { title: 'Visit', groups: [{ id: 'g1', title: 'Vitals', items: [
  { id: 'q1', text: 'Creatinine', type: 'decimal', unit: 'mg/dL', system: 'http://loinc.org', code: '2160-0' },
  { id: 'q2', text: 'Notes', type: 'string' }] }] };

test('case and cohort analytics are drafted from a form and linked to it', async () => {
  const c = await draftFromForm('case', 'form.emr.Visit', spec, context), h = await draftFromForm('cohort', 'form.emr.Visit', spec, context);
  assert.equal(c.formId, 'form.emr.Visit');
  assert.equal(c.runsAs[2], `${c.id}-review`);
  assert.deepStrictEqual([h.runsAs, h.status], [['overview'], 'partial']);
  assert.match(h.missing, /Notes/);
});
test('a form without a usable lab gets none', async () => {
  const none = { title: 'x', groups: [{ id: 'g1', title: 'a', items: [spec.groups[0].items[1]] }] };
  await assert.rejects(draftFromForm('case', 'form.phr.x', none, context), /LOINC/);
  await assert.rejects(draftFromForm('cohort', 'form.phr.x', none, context), /lab/);
});

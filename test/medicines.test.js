import test from 'node:test';
import assert from 'node:assert';
import { medicineContext, activeMedicines, RXNORM } from '../app/medicines.js';
import { toPlanDefinition } from '../app/rules.js';

test('metformin gives monitoring and contraindication items with a source', () => {
  const { forms, rules, sources, unknown } = medicineContext(['6809', '999']);
  const texts = forms[0].item.flatMap(g => g.item.map(i => i.text)).join('; ');
  assert.match(texts, /eGFR.*Vitamin B12.*hypersensitivity.*metabolic acidosis/);
  assert.match(sources[0].url, /dailymed/);
  assert.deepStrictEqual(unknown, ['999']);
  assert.ok(toPlanDefinition(rules, { id: 'm', title: 'm' }).action.every(a => a.textEquivalent === 'LLM draft, not reviewed' && a.documentation));
});
test('only the patient’s active medicines are read', () => {
  const med = (patient, status, code) => ({ resourceType: 'MedicationStatement', status, subject: { reference: `Patient/${patient}` }, medicationCodeableConcept: { coding: [{ system: RXNORM, code }] } });
  assert.deepStrictEqual(activeMedicines([med('a', 'active', '6809'), med('a', 'completed', '1'), med('b', 'active', '2')], 'a'), ['6809']);
});

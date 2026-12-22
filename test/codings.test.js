import test from 'node:test';
import assert from 'node:assert';
import { codings, saveCodings, resetCodings, withDefaults, applyKind, SYSTEMS, DEFAULTS } from '../app/codings.js';

const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };

test('defaults are LOINC, RxNorm and SNOMED CT, and can be changed and restored', () => {
  const s = memory();
  assert.deepStrictEqual(codings(s), { lab: SYSTEMS.LOINC, medication: SYSTEMS.RxNorm, other: SYSTEMS['SNOMED CT'] });
  saveCodings({ other: SYSTEMS['ICD-10'] }, s);
  assert.deepStrictEqual(codings(s), { ...DEFAULTS, other: SYSTEMS['ICD-10'] });
  resetCodings(s);
  assert.deepStrictEqual(codings(s), DEFAULTS);
});
test('drafted items get the default for their kind and keep a stated system', () => {
  const spec = withDefaults({ groups: [{ items: [{ kind: 'lab' }, { kind: 'medication' }, { kind: 'odd' }, { kind: 'other', system: SYSTEMS.LOINC, code: '8480-6' }] }] }, DEFAULTS);
  assert.deepStrictEqual(spec.groups[0].items.map(x => x.system), [SYSTEMS.LOINC, SYSTEMS.RxNorm, SYSTEMS['SNOMED CT'], SYSTEMS.LOINC]);
});
test('changing kind swaps a default system and drops its code', () => {
  assert.deepStrictEqual(applyKind({ kind: 'lab', system: SYSTEMS.LOINC, code: '4548-4' }, 'medication', DEFAULTS), { kind: 'medication', system: SYSTEMS.RxNorm, code: '' });
});

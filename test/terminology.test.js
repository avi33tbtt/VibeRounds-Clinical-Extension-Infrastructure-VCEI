import test from 'node:test';
import assert from 'node:assert';
import { verify, blockers, codesIn, keyOf, RXNORM } from '../app/terminology.js';

const reply = body => async () => ({ ok: true, json: async () => body });
const answer = ok => reply({ parameter: [{ name: 'result', valueBoolean: ok }] });
const loinc = { system: 'http://loinc.org', code: '4548-4' };

test('true, false and uncheckable codes', async () => {
  assert.equal((await verify(loinc, answer(true))).status, 'verified');
  assert.equal((await verify(loinc, answer(false))).status, 'false');
  assert.equal((await verify(loinc, async () => { throw new Error('offline'); })).status, 'unverified');
  assert.equal((await verify(loinc, async () => ({ ok: false }))).status, 'unverified');
  assert.equal((await verify({ system: 'urn:local', code: '1' }, answer(true))).status, 'unverified');
  assert.equal((await verify({ system: RXNORM, code: '6809' }, reply({ properties: { name: 'metformin' } }))).status, 'verified');
  assert.equal((await verify({ system: RXNORM, code: '999999999' }, reply({}))).status, 'false');
});
test('a false code blocks publish', () => {
  const codes = codesIn({ codes: [loinc] }, [{ title: 'F', groups: [{ items: [{ text: 'x', system: 'http://loinc.org', code: '0-0' }, { text: 'no code' }] }] }]);
  const bad = blockers(codes, { [keyOf(loinc)]: { status: 'verified' }, 'http://loinc.org|0-0': { status: 'false' } });
  assert.deepStrictEqual(bad.map(c => [c.code, c.status]), [['0-0', 'false']]);
});

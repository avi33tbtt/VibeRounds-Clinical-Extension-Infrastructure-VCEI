import test from 'node:test';
import assert from 'node:assert';
import { guideSteps } from '../app/guide.js';

const states = r => Object.fromEntries(r.steps.map(s => [s.id, s.state]));
const bad = [{ code: '1-1', status: 'unverified', where: 'Form: A' }];

test('a new draft: rules are next, publishing waits for codes', () => {
  const r = guideSteps({ codes: 1, bad });
  assert.deepStrictEqual(states(r), { draft: 'done', rules: 'todo', case: 'todo', cohort: 'todo', codes: 'todo', publish: 'blocked', merge: 'blocked' });
  assert.equal(r.next, 'rules');
});
test('rules and analytics can be skipped', () => {
  const r = guideSteps({ decided: { rules: 'skip' }, connected: { case: false, cohort: false }, codes: 1 });
  assert.deepStrictEqual(states(r), { draft: 'done', rules: 'skipped', case: 'skipped', cohort: 'skipped', codes: 'done', publish: 'todo', merge: 'blocked' });
  assert.equal(r.next, 'publish');
});
test('included analytics that cannot be made are blocked and say why', () => {
  const r = guideSteps({ rules: 1, decided: { case: 'include', cohort: 'include' }, links: { case: {} }, notes: ['No cohort files: no LOINC.'], codes: 1 });
  assert.equal(states(r).case, 'done');
  assert.equal(states(r).cohort, 'blocked');
  assert.equal(r.steps[3].note, 'No cohort files: no LOINC.');
});
test('a false code, no codes or a package problem block publishing', () => {
  assert.equal(states(guideSteps({ codes: 1, bad: [{ code: '0-0', status: 'false', where: 'Form: B' }] })).codes, 'blocked');
  assert.equal(states(guideSteps({ codes: 0 })).publish, 'blocked');
  assert.equal(guideSteps({ codes: 1, problem: 'Choose targets.' }).steps[5].note, 'Choose targets.');
});
test('after publishing, the merge is waited for; an edit asks to publish again', () => {
  const pr = { number: 3 }, done = guideSteps({ rules: 1, codes: 1, pr, current: true });
  assert.equal(states(done).publish, 'done');
  assert.equal(states(done).merge, 'todo');
  const edited = guideSteps({ rules: 1, codes: 1, pr, current: false });
  assert.equal(states(edited).publish, 'todo');
  assert.match(edited.steps[5].note, /changed after pull request #3/);
});

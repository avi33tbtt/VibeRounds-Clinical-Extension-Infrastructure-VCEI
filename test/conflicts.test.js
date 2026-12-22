import test from 'node:test';
import assert from 'node:assert';
import { mergeRules, resolve } from '../app/conflicts.js';
import { EXAMPLE_RULES } from '../app/examples.js';

const sets = Object.entries(EXAMPLE_RULES).map(([name, rules]) => ({ name, rules }));
test('differing targets are kept with their sources until the user chooses', () => {
  const found = mergeRules(sets);
  assert.equal(found.rules.length, 0);
  assert.deepStrictEqual(found.conflicts[0].options.map(o => [o.from, o.rule.value]), [['Type 2 diabetes (demo)', 180], ['Hypertension (demo)', 160]]);
  assert.throws(() => resolve(found, {}), /Choose/);
  assert.deepStrictEqual(resolve(found, { [found.conflicts[0].key]: 1 }).map(r => r.value), [160]);
});
test('identical targets are one rule, not a conflict', () => {
  const found = mergeRules([sets[0], { name: 'again', rules: sets[0].rules }]);
  assert.equal(found.conflicts.length, 0);
  assert.equal(found.rules.length, 1);
});

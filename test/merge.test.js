import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { mergeForms } from '../app/merge.js';
import { EXAMPLES } from '../app/examples.js';

const dm2 = JSON.parse(readFileSync('packages/dm2-monitoring/questionnaire.json'));
const all = (items, out = []) => { for (const i of items) { out.push(i); all(i.item ?? [], out); } return out; };

for (const [name, first] of [['the DM2 package', dm2], ['the DM2 demo', EXAMPLES['Type 2 diabetes (demo)']]]) {
  test(`${name} + HTN has no duplicate codes or linkIds`, () => {
    const { questionnaire, merged } = mergeForms([first, EXAMPLES['Hypertension (demo)']]);
    const items = all(questionnaire.item), codes = items.flatMap(i => (i.code ?? []).map(c => c.code));
    assert.equal(new Set(codes).size, codes.length);
    assert.equal(new Set(items.map(i => i.linkId)).size, items.length);
    assert.ok(codes.includes('2823-3') && merged.length > 0);
  });
}
test('expressions follow an item that was merged away', () => {
  const item = (linkId, code, extra) => ({ linkId, text: linkId, type: 'decimal', ...(code && { code: [{ system: 's', code }] }), ...extra });
  const calc = { extension: [{ url: 'calc', valueExpression: { expression: "%resource.item.where(linkId='w2').answer" } }] };
  const { questionnaire } = mergeForms([{ title: 'a', item: [item('w1', '1')] }, { title: 'b', item: [item('w2', '1'), item('x', '2', calc)] }]);
  assert.match(questionnaire.item[1].extension[0].valueExpression.expression, /linkId='w1'/);
});

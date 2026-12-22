import test from 'node:test';
import assert from 'node:assert';
import { askJson } from '../app/llm.js';

const schema = { type: 'object', required: ['a'], properties: { a: { type: 'string' } } };
const fake = (...replies) => { const f = async () => { f.calls++; const content = replies.shift(); return { ok: true, json: async () => ({ choices: [{ message: { content } }] }) }; }; f.calls = 0; return f; };
const s = { key: 'k', model: 'm' };

test('bad output is retried once, then accepted', async () => {
  const f = fake('nonsense', '```json\n{"a":"ok"}\n```');
  assert.deepStrictEqual(await askJson(s, 'p', schema, f), { a: 'ok' });
  assert.equal(f.calls, 2);
});
test('bad output is rejected after one retry', async () => {
  const f = fake('{"a":1}', '{}', '{"a":"late"}');
  await assert.rejects(askJson(s, 'p', schema, f), /rejected twice/);
  assert.equal(f.calls, 2);
});

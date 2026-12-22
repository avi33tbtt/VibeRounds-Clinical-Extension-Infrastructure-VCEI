import test from 'node:test';
import assert from 'node:assert';
import { sendWithConsent } from '../app/consent.js';

test('nothing is sent without consent, and only the shown text is sent with it', async () => {
  const sent = [];
  const fetcher = async (url, init) => { sent.push(JSON.parse(init.body).messages[1].content); return { ok: true, json: async () => ({ choices: [{ message: { content: '{"problems":[{"name":"a","reason":"b","forms":[]}]}' } }] }) }; };
  for (const consent of [false, undefined, 'yes']) await assert.rejects(sendWithConsent({ key: 'k', model: 'm' }, 'shown', consent, fetcher), /Nothing was sent/);
  assert.equal(sent.length, 0);
  await sendWithConsent({ key: 'k', model: 'm' }, 'shown', true, fetcher);
  assert.deepStrictEqual(sent, ['shown']);
});

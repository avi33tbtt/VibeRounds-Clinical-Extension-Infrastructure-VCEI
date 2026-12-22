import test from 'node:test';
import assert from 'node:assert';
import { server } from '../server.js';

test('serves app/ and nothing outside it', async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.match(await (await fetch(`${base}/`)).text(), /Clinical Intelligence Studio/);
    assert.equal((await fetch(`${base}/app.js`)).status, 200);
    for (const p of ['/..%2fpackage.json', '/nope', '/%E0%A4%A']) assert.equal((await fetch(base + p)).status, 404);
  } finally { server.close(); }
});

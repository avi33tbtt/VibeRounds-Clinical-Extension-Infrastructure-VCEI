import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// SHA-256 of packages/core/schema/vcei-form-1.schema.json in Vibe-Rounds-Contextual-EMR. Update both together.
const EMR = '1d5af5891b801c0b186693f79763d96b7355ca891df2ba4831cd426a225fbd38';

test('the vcei-form/1 schema matches the EMR copy', async () => {
  const text = await readFile(new URL('../schema/vcei-form-1.schema.json', import.meta.url));
  assert.equal(createHash('sha256').update(text).digest('hex'), EMR);
});

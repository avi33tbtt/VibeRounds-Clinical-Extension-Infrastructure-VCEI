import { readFileSync } from 'node:fs';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const ajv = new Ajv({ allErrors: true, allowUnionTypes: true });
addFormats(ajv);
const cache = new Map();

export function validate(name, data) {
  if (!cache.has(name)) cache.set(name, ajv.compile(JSON.parse(readFileSync(new URL(`../schema/${name}.schema.json`, import.meta.url)))));
  const check = cache.get(name);
  return { ok: check(data), errors: check.errors ?? [] };
}

import { readFileSync, readdirSync } from 'node:fs';

export const file = (name, text) => ({ name, size: Buffer.byteLength(text), text: async () => text });
const dir = new URL('./fixtures/synthetic/', import.meta.url);
export const fixtures = () => readdirSync(dir).map(n => file(n, readFileSync(new URL(n, dir), 'utf8')));

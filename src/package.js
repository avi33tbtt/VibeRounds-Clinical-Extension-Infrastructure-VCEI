import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { validate } from './validate.js';

// Returns a list of problems; empty means the manifest and its files agree.
export function checkPackage(dir, manifest = JSON.parse(readFileSync(join(dir, 'manifest.json')))) {
  const { ok, errors } = validate('manifest', manifest);
  if (!ok) return errors.map(e => `${e.instancePath || 'manifest'} ${e.message}`);
  return manifest.files.flatMap(f => {
    let bytes;
    try { bytes = readFileSync(join(dir, f.path)); } catch { return [`${f.path}: missing`]; }
    const same = bytes.length === f.bytes && createHash('sha256').update(bytes).digest('hex') === f.sha256;
    return same ? [] : [`${f.path}: differs from the manifest`];
  });
}

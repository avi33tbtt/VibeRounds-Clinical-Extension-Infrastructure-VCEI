import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { validate } from './validate.js';

// Returns a list of problems; empty means the manifest and its files agree.
export function checkPackage(dir, manifest = JSON.parse(readFileSync(join(dir, 'manifest.json')))) {
  const { ok, errors } = validate('manifest', manifest);
  if (!ok) return errors.map(e => `${e.instancePath || 'manifest'} ${e.message}`);
  const files = manifest.files.flatMap(f => {
    let bytes;
    try { bytes = readFileSync(join(dir, f.path)); } catch { return [`${f.path}: missing`]; }
    const same = bytes.length === f.bytes && createHash('sha256').update(bytes).digest('hex') === f.sha256;
    return same ? [] : [`${f.path}: differs from the manifest`];
  });
  return files.length ? files : checkLinks(manifest, path => readFileSync(join(dir, path)));
}

// "links" names the case and cohort analytics connected to the form; each must be a listed file that says the same.
export function checkLinks({ links = {}, files }, read) {
  const problems = [];
  const json = (path, role) => {
    if (!files.some(f => f.path === path && f.role === role)) { problems.push(`links: ${path} is not listed with role ${role}`); return null; }
    return JSON.parse(read(path).toString('utf8'));
  };
  if (links.case) {
    const pathway = json('case/pathway.json', 'case'), profile = json('case/profile.json', 'case');
    if (pathway && pathway.key !== links.case.pathway) problems.push('links: case pathway key differs from the file');
    if (profile && (profile.key !== links.case.profile || profile.template !== links.case.pathway)) problems.push('links: case profile key or template differs');
  }
  if (links.cohort) {
    const module = json('cohort/module.json', 'cohort'), rules = json('cohort/rules.json', 'cohort');
    if (module && module.key !== links.cohort.module) problems.push('links: cohort module key differs from the file');
    if (module && rules && (module.rules?.id !== rules.id || module.rules?.checksum !== `sha256:${createHash('sha256').update(read('cohort/rules.json')).digest('hex')}`)) problems.push('links: cohort rule pack does not match the module');
  }
  return problems;
}

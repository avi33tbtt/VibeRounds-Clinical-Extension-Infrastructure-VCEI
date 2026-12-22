// Counts which patients each rule would flag, using each patient's latest value for the rule's code.
import { runRules } from './rules.js';
import { patientOf, dateOf } from './profile.js';

export function dryRun(plan, resources, evaluate) {
  const patients = new Set(), observations = new Map();
  for (const r of resources) {
    const id = patientOf(r);
    if (!id) continue;
    patients.add(id);
    if (r.resourceType !== 'Observation' || ['entered-in-error', 'cancelled'].includes(r.status)) continue;
    for (const c of r.code?.coding ?? []) {
      const key = `${id}|${c.system}|${c.code}`, seen = observations.get(key);
      if (!seen || dateOf(r) > dateOf(seen)) observations.set(key, r);
    }
  }
  const ids = [...patients].sort();
  return (plan.action ?? []).map(a => {
    const { system, code } = a.code[0].coding[0];
    const row = { id: a.id, title: a.title, level: '', evidence: a.textEquivalent, fired: [], clear: [], noData: [], unitDiffers: [], notANumber: [] };
    const bucket = { fired: row.fired, clear: row.clear, 'unit-differs': row.unitDiffers, 'not-a-number': row.notANumber };
    row.level = { routine: 'info', urgent: 'warning', stat: 'critical' }[a.priority];
    for (const id of ids) {
      const latest = observations.get(`${id}|${system}|${code}`);
      if (!latest) row.noData.push(id);
      else bucket[runRules({ action: [a] }, latest, evaluate)[0].status].push(id);
    }
    return row;
  });
}

// Analytic records: { id, scope, title, intent, disease, runsAs, status, requires?, missing?, formId? }.
// status needs-app-change = a request: kept and listed, never published as runnable.
import { matchAnalytic } from './match.js';
import { keyFor } from './keys.js';

export function makeItem({ name, reason }, scope, context, formId) {
  const match = matchAnalytic({ name, reason }, scope, context);
  return { id: keyFor(context.title, `${formId ? `${formId.slice(5)} ` : ''}${name} ${scope}`), scope, title: name, intent: reason ?? '', disease: context.title, ...match, ...(formId && { formId }) };
}
export const upsert = (list, item) => [...list.filter(x => !(x.id === item.id && x.scope === item.scope)), item];
export const statusText = m => [
  { ready: 'Ready', partial: 'Partial', 'needs-app-change': 'Needs an app change: saved as a request only' }[m.status],
  m.runsAs.length ? `runs as ${m.runsAs.join(', ')}` : '', m.missing ? `missing: ${m.missing}` : '', m.requires ? `requires ${m.requires} installed and on` : ''
].filter(Boolean).join('; ');

const same = (a, b) => a.id === b.id && a.scope === b.scope;
export const change = (list, item, patch) => list.map(x => same(x, item) ? { ...x, ...patch } : x);
export const remove = (list, item) => list.filter(x => !same(x, item));
export const byDisease = list => Object.entries(Object.groupBy(list, x => x.disease)).sort(([a], [b]) => a.localeCompare(b));

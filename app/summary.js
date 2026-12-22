// The only thing built from imported data that may go to the LLM: codes, units and counts.
// No values, dates, patient ids or names from the data. The user sees the exact text first.
import { askJson } from './llm.js';
import { profile } from './profile.js';

export const SMALL = 5; // counts below this are hidden
const hide = n => n < SMALL ? `<${SMALL}` : n;
const CODE = /^[A-Z0-9][A-Z0-9.-]{0,17}$/i, UNIT = /^[A-Za-z0-9%\[\]{}\/.*^_-]{1,16}$/;
export const reviewKey = r => [r.type, r.system, r.code || r.display].join('|');
// Local code names and free text can hold identifiers, so each is sent only if the user ticks it.
export const needsReview = r => !r.mapped || !CODE.test(r.code);

export function summarise(resources, include = new Set()) {
  const p = profile(resources);
  const rows = p.rows.filter(r => !needsReview(r) || include.has(reviewKey(r))).map(r => {
    const units = {};
    for (const [u, n] of Object.entries(r.units)) { const k = UNIT.test(u) ? u : 'other'; units[k] = (units[k] ?? 0) + n; }
    return { type: r.type, system: r.system, code: needsReview(r) ? r.code || r.display : r.code, records: hide(r.count), patients: hide(r.patients),
      ...(Object.keys(units).length && { units: Object.fromEntries(Object.entries(units).map(([u, n]) => [u, hide(n)])) }) };
  });
  return { patients: hide(p.patients), rows };
}

export const promptFor = summary => `Data summary (codes, units and counts only): ${JSON.stringify(summary)}\nSuggest what a form designer should check: codes to use, local codes to map, mixed units. Short notes only.`;
export const NOTES = { type: 'object', required: ['notes'], properties: { notes: { type: 'array', items: { type: 'string' } } } };
// Takes the previewed text itself, so what was shown is what is sent.
export const sendSummary = (settings, text, fetcher) => askJson(settings, text, NOTES, fetcher);

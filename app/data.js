import { importFiles, MAX_BYTES } from './import.js';
import { profile } from './profile.js';
import { h, busy, onScreen } from './store.js';

// Imported records live only in this variable. They are never stored, downloaded or published.
export const data = { resources: [], report: [] };

export const table = (head, rows) => h('div', { className: 'scroll' }, h('table', {},
  h('tr', {}, ...head.map(t => h('th', { textContent: t }))), ...rows.map(r => h('tr', {}, ...r.map(t => h('td', { textContent: t }))))));

function summary() {
  const p = profile(data.resources);
  const units = r => Object.entries(r.units).map(([u, n]) => `${u} (${n})`).join(', ') + (Object.keys(r.units).length > 1 ? ' MIXED UNITS' : '');
  const unmapped = p.rows.filter(r => !r.mapped);
  return [h('h3', { textContent: 'Data profile' }), h('p', { textContent: `${p.patients} patients.` }),
    table(['Type', 'Code', 'Name', 'Records', 'Patients', 'Units', 'Text values', 'Latest'],
      p.rows.map(r => [r.type, r.code || '(no code)', r.display, r.count, r.patients, units(r), r.text || '', r.latest])),
    h('p', { textContent: unmapped.length ? `Unmapped local codes or free text: ${unmapped.map(r => r.code || r.display || '(blank)').join(', ')}` : 'No unmapped local codes.' })];
}

onScreen('data', main => {
  const input = h('input', { id: 'files', type: 'file', multiple: true, accept: '.json,.ndjson,.jsonl,.csv' });
  const status = h('p', { role: 'status' }), out = h('div');
  const load = h('button', { textContent: 'Load files' }), clear = h('button', { textContent: 'Clear data' });
  const draw = () => out.replaceChildren(h('p', { textContent: `${data.resources.length} records in memory.` }),
    h('ul', {}, ...data.report.map(f => h('li', { textContent: f.ok
      ? `${f.name}: ${f.count} loaded${f.skipped ? `, ${f.skipped} skipped (${f.problems.join(' ')})` : ''}`
      : `${f.name}: not loaded. ${f.problems[0]}` }))), ...(data.resources.length ? summary() : []));
  load.onclick = () => busy(load, status, async () => {
    if (!input.files.length) throw new Error('Choose files first.');
    Object.assign(data, await importFiles([...input.files])); draw();
  });
  clear.onclick = () => { data.resources = []; data.report = []; input.value = ''; draw(); };
  main.append(h('p', { textContent: `Synthetic, or de-identified and legally permitted, data only. Up to ${MAX_BYTES / 1048576} MB. Read in this browser and cleared when the page closes.` }),
    h('label', { htmlFor: 'files', textContent: 'FHIR JSON, NDJSON or Synthea CSV' }), input, load, clear, status, out);
  draw();
});

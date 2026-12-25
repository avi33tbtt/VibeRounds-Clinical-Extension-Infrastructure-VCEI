import { importFiles, MAX_BYTES } from './import.js';
import { profile, patientOf } from './profile.js';
import { prefill } from './prefill.js';
import { summarise, promptFor, sendSummary, needsReview, reviewKey, SMALL } from './summary.js';
import { load as settings } from './settings.js';
import { h, get, busy, onScreen } from './store.js';

// Imported records live only in this variable. They are never stored, downloaded or published.
export const data = { resources: [], report: [] };

export const table = (head, rows) => h('div', { className: 'scroll' }, h('table', {},
  h('tr', {}, ...head.map(t => h('th', { textContent: t }))), ...rows.map(r => h('tr', {}, ...r.map(t => h('td', { textContent: t }))))));

// A patient picker over the imported data. draw(id) returns the elements to show below it.
export function patientPicker(draw) {
  const ids = [...new Set(data.resources.map(patientOf).filter(Boolean))].sort();
  const out = h('div'), select = h('select', {}, ...ids.map(i => h('option', { textContent: i })));
  select.onchange = () => out.replaceChildren(...draw(select.value));
  select.onchange();
  return [h('label', {}, 'Patient', select), out];
}

function prefillPreview() {
  const questionnaire = get('questionnaire');
  const head = h('h3', { textContent: 'Pre-fill preview' });
  if (!questionnaire) return [head, h('p', { textContent: 'Draft a form first to see how it pre-fills.' })];
  return [head, h('p', { textContent: `Form: ${questionnaire.title}. Latest value per code. Units are not converted.` }),
    ...patientPicker(id => [table(['Question', 'Filled value', 'Date', 'Why empty'], prefill(questionnaire, data.resources, id)
      .map(r => [r.text, r.filled ? `${r.value}${r.unit ? ` ${r.unit}` : ''}` : '', r.date ?? '', r.why ?? '']))])];
}

function llmSummary() {
  const include = new Set(), status = h('p', { role: 'status' }), notes = h('ul');
  const preview = h('textarea', { rows: 8, readOnly: true });
  const agree = h('input', { type: 'checkbox' }), send = h('button', { className: 'primary', textContent: 'Send summary', disabled: true });
  const update = () => { preview.value = promptFor(summarise(data.resources, include)); agree.checked = false; send.disabled = true; };
  agree.onchange = () => { send.disabled = !agree.checked; };
  send.onclick = () => busy(send, status, async () => {
    const answer = await sendSummary(settings(), preview.value);
    notes.replaceChildren(...answer.notes.map(n => h('li', { textContent: n })));
  });
  const review = profile(data.resources).rows.filter(needsReview).map(r => {
    const box = h('input', { type: 'checkbox' });
    box.onchange = () => { box.checked ? include.add(reviewKey(r)) : include.delete(reviewKey(r)); update(); };
    return h('label', {}, box, ` Include ${r.type}: ${r.code || r.display || '(blank)'}`);
  });
  update();
  return [h('h3', { textContent: 'Ask the model about this data (optional)' }),
    h('p', { textContent: `Only codes, units and counts are sent. Counts under ${SMALL} are hidden.` }),
    ...(review.length ? [h('p', { textContent: 'Local codes and free text can identify people. Tick only those you have checked.' }), ...review] : []),
    h('label', {}, 'Exactly what will be sent', preview), h('label', {}, agree, ' I have read this and agree to send it'), send, status, notes];
}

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
  const load = h('button', { className: 'primary', textContent: 'Load files' }), clear = h('button', { textContent: 'Clear data' });
  const draw = () => out.replaceChildren(h('p', { textContent: `${data.resources.length} records in memory.` }),
    h('ul', {}, ...data.report.map(f => h('li', { textContent: f.ok
      ? `${f.name}: ${f.count} loaded${f.skipped ? `, ${f.skipped} skipped (${f.problems.join(' ')})` : ''}`
      : `${f.name}: not loaded. ${f.problems[0]}` }))), ...(data.resources.length ? [...summary(), ...prefillPreview(), ...llmSummary()] : []));
  load.onclick = () => busy(load, status, async () => {
    if (!input.files.length) throw new Error('Choose files first.');
    Object.assign(data, await importFiles([...input.files])); draw();
  });
  clear.onclick = () => { data.resources = []; data.report = []; input.value = ''; draw(); };
  main.append(h('p', { textContent: `Synthetic, or de-identified and legally permitted, data only. Up to ${MAX_BYTES / 1048576} MB. Read in this browser and cleared when the page closes.` }),
    h('label', { htmlFor: 'files', textContent: 'FHIR JSON, NDJSON or Synthea CSV' }), input, load, clear, status, out);
  draw();
});

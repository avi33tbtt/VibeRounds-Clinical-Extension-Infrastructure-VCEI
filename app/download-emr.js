// Download of the draft as an EMR form file, with the list of what was left out.
import { toEmrForm } from './export-emr.js';
import { fromContext } from './export-case.js';
import { jsonText } from './export-cohort.js';
import { get, h, onScreen } from './store.js';

export function draftEmrForm() {
  const context = get('context');
  if (!context?.confirmed) throw new Error('Confirm a context first.');
  if (get('conflicts')) throw new Error('Choose between the conflicting targets on the Combine screen first.');
  const { key, snomed, icd10 } = fromContext(context);
  const contexts = context.codes?.length ? context.codes : [snomed && { system: 'http://snomed.info/sct', code: snomed }, icd10 && { system: 'http://hl7.org/fhir/sid/icd-10', code: icd10 }].filter(Boolean);
  return toEmrForm({ questionnaire: get('questionnaire'), id: key, contexts, audience: get('selected')?.audience, rules: get('rules') ?? [] });
}

export const droppedList = dropped => dropped.length
  ? [h('p', { textContent: 'Not carried over to the EMR:' }), h('ul', {}, ...dropped.map(d => h('li', { textContent: d })))]
  : [h('p', { textContent: 'Everything was carried over.' })];

onScreen('publish', main => {
  const status = h('p', { role: 'status' }), out = h('div');
  const go = h('button', { textContent: 'Build EMR form' });
  go.onclick = () => {
    out.replaceChildren(); status.textContent = '';
    try {
      const { form, dropped } = draftEmrForm();
      const name = `${form.id}-${form.version}.json`;
      out.append(h('a', { textContent: name, download: name, href: URL.createObjectURL(new Blob([jsonText(form)], { type: 'application/json' })) }),
        h('p', { textContent: 'Draft form for the Contextual EMR.' }), ...droppedList(dropped));
    } catch (e) { status.textContent = e.message; }
  };
  main.append(h('h3', { textContent: 'Download EMR form' }), go, status, out);
});

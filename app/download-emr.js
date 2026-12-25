// Download or publish the draft as an EMR form file, with the list of what was left out.
import { toEmrForm } from './export-emr.js';
import { isOpened } from './draft.js';
import { fromContext } from './export-case.js';
import { openEmrPullRequest, emrCodes } from './emr-pr.js';
import { MARKETPLACE } from './github-pr.js';
import { blockers, verify, keyOf } from './terminology.js';
import { jsonText } from './export-cohort.js';
import { publishable } from './publish-analytics.js';
import { getRules, getConflicts } from './form-rules.js';
import { get, set, h, busy, onScreen } from './store.js';

export function draftEmrForm() {
  if (isOpened()) throw new Error('An opened FHIR form cannot be turned into an EMR form.');
  const context = get('context');
  if (!context?.confirmed) throw new Error('Confirm a context first.');
  if (getConflicts()) throw new Error('Choose between the conflicting targets on the Combine screen first.');
  const { key, snomed, icd10 } = fromContext(context, get('formName') ?? get('questionnaire')?.title);
  const contexts = context.codes?.length ? context.codes : [snomed && { system: 'http://snomed.info/sct', code: snomed }, icd10 && { system: 'http://hl7.org/fhir/sid/icd-10', code: icd10 }].filter(Boolean);
  return toEmrForm({ questionnaire: get('questionnaire'), id: key, contexts, audience: get('selected')?.audience, rules: getRules() });
}

export const droppedList = dropped => dropped.length
  ? [h('p', { textContent: 'Not carried over to the EMR:' }), h('ul', {}, ...dropped.map(d => h('li', { textContent: d })))]
  : [h('p', { textContent: 'Everything was carried over.' })];

onScreen('analytics', main => {
  const status = h('p', { role: 'status' }), out = h('div');
  const go = h('button', { className: 'primary', textContent: 'Build EMR form' });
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

  // The token stays in this input only. It is never stored.
  const token = h('input', { id: 'emr-token', type: 'password', autocomplete: 'off' });
  const open = h('button', { className: 'primary', textContent: 'Publish EMR form' });
  const said = h('p', { role: 'status' }), result = h('div');
  open.onclick = () => busy(open, said, async () => {
    result.replaceChildren();
    const { form, dropped } = draftEmrForm();
    const codes = emrCodes(form), results = get('codes') ?? {};
    for (const c of codes) if (results[keyOf(c)]?.status !== 'verified') results[keyOf(c)] = await verify(c);
    set('codes', results);
    const bad = blockers(codes, results);
    if (!codes.length || bad.length) throw new Error(bad.length ? `Publishing is blocked, codes not verified: ${bad.map(c => c.code).join(', ')}.` : 'Publishing is blocked: the form has no codes to verify.');
    const pr = await openEmrPullRequest({ token: token.value, repo: MARKETPLACE, form, analytics: publishable(get('items')) });
    token.value = '';
    result.append(h('a', { href: pr.url, textContent: `Pull request #${pr.number}`, target: '_blank', rel: 'noopener noreferrer' }), ...droppedList(dropped));
  });
  main.append(h('h3', { textContent: 'Publish EMR form as a pull request' }),
    h('label', { htmlFor: 'emr-token', textContent: 'Your fine-grained GitHub token (Contents and Pull requests: write)' }), token, open, said, result);
});

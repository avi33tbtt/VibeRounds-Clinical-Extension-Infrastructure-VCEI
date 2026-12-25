import { askJson } from './llm.js';
import { codings } from './codings.js';
import { load } from './settings.js';
import { dropDraftedForms } from './form-rules.js';
import { get, set, drop, h, busy, onScreen } from './store.js';

const list = { type: 'array', items: { type: 'string' } };
export const CARD = { type: 'object', required: ['title', 'codes', 'synonyms', 'assumptions'], properties: {
  title: { type: 'string' }, synonyms: list, assumptions: list,
  codes: { type: 'array', items: { type: 'object', required: ['system', 'code', 'display'], properties: { system: { type: 'string' }, code: { type: 'string' }, display: { type: 'string' } } } } } };

const lines = t => t.split('\n').map(s => s.trim()).filter(Boolean);
const codeLine = c => [c.system, c.code, c.display].join(' | ');

onScreen('context', main => {
  const card = get('context');
  const disease = h('input', { id: 'disease', value: card?.query ?? '', placeholder: 'For example: type 2 diabetes' });
  const status = h('p', { role: 'status' }), out = h('div');
  const go = h('button', { className: 'primary', textContent: 'Draft context card' });
  go.onclick = () => busy(go, status, async () => {
    const query = disease.value.trim();
    if (!query) throw new Error('Enter a disease first.');
    const data = await askJson(load(), `Context card for the disease "${query}": standard title, codes in ${codings().other} (also ICD-10), synonyms, and assumptions to confirm (age group, care setting, country, units).`, CARD);
    drop('map'); dropDraftedForms();
    set('context', { ...data, query, confirmed: false });
    edit(get('context'));
  });
  function edit(c) {
    const area = (id, label, value) => [h('label', { htmlFor: id, textContent: label }), h('textarea', { id, rows: 5, value })];
    const save = h('button', { className: 'primary', textContent: 'Confirm context' });
    out.replaceChildren(
      h('p', { textContent: 'LLM draft. Codes are not verified.' }),
      h('label', { htmlFor: 'title', textContent: 'Title' }), h('input', { id: 'title', value: c.title }),
      ...area('codes', 'Codes, one per line: system | code | name', c.codes.map(codeLine).join('\n')),
      ...area('synonyms', 'Synonyms, one per line', c.synonyms.join('\n')),
      ...area('assumptions', 'Assumptions, one per line', c.assumptions.join('\n')), save);
    save.onclick = () => {
      const v = id => out.querySelector(`#${id}`).value;
      drop('map'); dropDraftedForms();
      set('context', { query: c.query, confirmed: true, title: v('title').trim(), synonyms: lines(v('synonyms')), assumptions: lines(v('assumptions')),
        codes: lines(v('codes')).map(l => { const [system, code, ...d] = l.split('|').map(s => s.trim()); return { system, code: code ?? '', display: d.join(' | ') }; }) });
      status.textContent = 'Context confirmed. Open Map next.';
    };
  }
  main.append(h('label', { htmlFor: 'disease', textContent: 'Disease' }), disease, go, status, out);
  if (card) edit(card);
});

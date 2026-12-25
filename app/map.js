import { askJson } from './llm.js';
import { load } from './settings.js';
import { makeItem, upsert, statusText } from './items.js';
import { draftFromForm } from './form-analytics.js';
import { get, set, h, busy, onScreen } from './store.js';

const entries = { type: 'array', items: { type: 'object', required: ['name', 'reason'], properties: { name: { type: 'string' }, reason: { type: 'string' } } } };
const sections = [['emrForms', 'EMR forms'], ['phrForms', 'PHR forms'], ['caseAnalytics', 'Case analytics'], ['cohortAnalytics', 'Cohort analytics']];
export const MAP = { type: 'object', required: sections.map(s => s[0]), properties: Object.fromEntries(sections.map(s => [s[0], entries])) };

onScreen('map', main => {
  const context = get('context');
  if (!context?.confirmed) return main.append(h('p', {}, 'Confirm a ', h('a', { href: '#context', textContent: 'context' }), ' first.'));
  const status = h('p', { role: 'status' }), out = h('div');
  const go = h('button', { className: 'primary', textContent: 'Draft map' });
  const draw = map => out.replaceChildren(...sections.flatMap(([id, title]) => [h('h3', { textContent: title }),
    h('ul', {}, ...map[id].map(e => {
      if (!id.endsWith('Forms')) {
        const item = makeItem(e, id === 'caseAnalytics' ? 'case' : 'cohort', context);
        const create = h('button', { textContent: (get('items') ?? []).some(x => x.id === item.id) ? 'Saved in Library' : item.status === 'needs-app-change' ? 'Save as request' : 'Create analytics' });
        create.onclick = () => { set('items', upsert(get('items') ?? [], item)); create.textContent = 'Saved in Library'; };
        return h('li', {}, `${e.name}: ${e.reason}`, h('br'), h('small', { textContent: statusText(item) }), h('br'), create);
      }
      const open = h('button', { textContent: e.name });
      open.onclick = () => { set('selected', { ...e, audience: id === 'emrForms' ? 'emr' : 'phr' }); location.hash = 'form'; };
      const formId = `form.${id === 'emrForms' ? 'emr' : 'phr'}.${e.name}`, said = h('small');
      const analytics = ['case', 'cohort'].map(scope => {
        const b = h('button', { textContent: `Draft ${scope} analytics`, disabled: !get(formId) });
        b.onclick = async () => {
          try {
            const item = await draftFromForm(scope, formId, get(formId), context);
            set('items', upsert(get('items') ?? [], item)); said.textContent = `Saved in Library. ${statusText(item)}`;
          } catch (err) { said.textContent = err.message; }
        };
        return b;
      });
      return h('li', {}, open, ` ${e.reason}`, h('br'), ...analytics, ...(get(formId) ? [] : [h('small', { textContent: ' Draft the form first.' })]), h('br'), said);
    }))]));
  go.onclick = () => busy(go, status, async () => {
    const map = await askJson(load(), `Map for this context: ${JSON.stringify(context)}. Suggest EMR forms, PHR forms, case analytics and cohort analytics. Names and short reasons only, at most 6 each.`, MAP);
    set('map', map); draw(map);
  });
  main.append(h('p', { textContent: `Context: ${context.title}. LLM draft.` }), go, status, out);
  if (get('map')) draw(get('map'));
});

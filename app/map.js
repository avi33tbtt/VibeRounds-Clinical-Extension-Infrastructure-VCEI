import { askJson } from './llm.js';
import { load } from './settings.js';
import { get, set, h, busy, onScreen } from './store.js';

const entries = { type: 'array', items: { type: 'object', required: ['name', 'reason'], properties: { name: { type: 'string' }, reason: { type: 'string' } } } };
const sections = [['emrForms', 'EMR forms'], ['phrForms', 'PHR forms'], ['caseAnalytics', 'Case analytics'], ['cohortAnalytics', 'Cohort analytics']];
export const MAP = { type: 'object', required: sections.map(s => s[0]), properties: Object.fromEntries(sections.map(s => [s[0], entries])) };

onScreen('map', main => {
  const context = get('context');
  if (!context?.confirmed) return main.append(h('p', {}, 'Confirm a ', h('a', { href: '#context', textContent: 'context' }), ' first.'));
  const status = h('p', { role: 'status' }), out = h('div');
  const go = h('button', { textContent: 'Draft map' });
  const draw = map => out.replaceChildren(...sections.flatMap(([id, title]) => [h('h3', { textContent: title }),
    h('ul', {}, ...map[id].map(e => {
      if (!id.endsWith('Forms')) return h('li', { textContent: `${e.name}: ${e.reason} (not exportable unless listed under Analytics)` });
      const open = h('button', { textContent: e.name });
      open.onclick = () => { set('selected', { ...e, audience: id === 'emrForms' ? 'emr' : 'phr' }); location.hash = 'form'; };
      return h('li', {}, open, ` ${e.reason}`);
    }))]));
  go.onclick = () => busy(go, status, async () => {
    const map = await askJson(load(), `Map for this context: ${JSON.stringify(context)}. Suggest EMR forms, PHR forms, case analytics and cohort analytics. Names and short reasons only, at most 6 each.`, MAP);
    set('map', map); draw(map);
  });
  main.append(h('p', { textContent: `Context: ${context.title}. LLM draft.` }), go, status, out);
  if (get('map')) draw(get('map'));
});

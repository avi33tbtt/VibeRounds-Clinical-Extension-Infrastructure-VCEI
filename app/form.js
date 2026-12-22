import { askJson } from './llm.js';
import { load } from './settings.js';
import { FORM, withIds, compile } from './questionnaire.js';
import { get, set, h, busy, onScreen } from './store.js';

onScreen('form', main => {
  const context = get('context'), selected = get('selected');
  if (!context?.confirmed || !selected) return main.append(h('p', {}, 'Open a form from the ', h('a', { href: '#map', textContent: 'map' }), ' first.'));
  const key = `form.${selected.audience}.${selected.name}`;
  const status = h('p', { role: 'status' }), out = h('div');
  const go = h('button', { textContent: get(key) ? 'Draft again (replaces edits)' : 'Draft this form' });

  function draw(spec) {
    const q = compile(spec);
    set(key, spec); set('questionnaire', q);
    out.replaceChildren(h('p', { textContent: 'LLM draft. Codes and units are not verified.' }),
      ...spec.groups.flatMap(g => [h('h3', { textContent: g.title }),
        h('ul', {}, ...g.items.map(x => h('li', { textContent: [x.text, x.type, x.unit, x.code].filter(Boolean).join(', ') })))]));
  }
  const generate = () => busy(go, status, async () => {
    const spec = await askJson(load(), `Form "${selected.name}" (${selected.audience === 'emr' ? 'for clinicians in an EMR' : 'for the patient at home'}). Purpose: ${selected.reason}. Context: ${JSON.stringify(context)}. At most 20 items. Units in UCUM. LOINC or SNOMED CT codes only where confident.`, FORM);
    draw(withIds(spec));
  });
  go.onclick = generate;
  main.append(h('p', { textContent: `${selected.name} (${selected.audience.toUpperCase()})` }), go, status, out);
  get(key) ? draw(get(key)) : generate();
});

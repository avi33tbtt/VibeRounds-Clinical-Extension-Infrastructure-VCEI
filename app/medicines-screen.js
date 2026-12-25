// Adds monitoring and contraindication items for known medicines to the current form.
import { MEDICINES, medicineContext, activeMedicines } from './medicines.js';
import { mergeForms } from './merge.js';
import { data, patientPicker } from './data.js';
import { currentForm, getRules, setRules, openForm } from './form-rules.js';
import { get, h, onScreen } from './store.js';

onScreen('medicines', main => {
  if (currentForm().startsWith('market.')) return main.append(h('p', { textContent: 'The open form came from the Marketplace. Medicine items cannot be added to it yet.' }));
  const out = h('div');
  function add(codes) {
    const found = medicineContext(codes), current = get('questionnaire');
    const notes = found.unknown.map(c => h('p', { textContent: `${c}: not in the medicine list. No items were added for it.` }));
    if (!found.forms.length) return out.replaceChildren(...notes, h('p', { textContent: 'Nothing to add.' }));
    const forms = [...(current ? [current] : []), ...found.forms];
    const { questionnaire } = mergeForms(forms, current?.title ?? found.forms[0].title);
    // Items join the open form. With no form open they start one, which does not take the loose rules.
    openForm(currentForm() || `medicine.${questionnaire.title}`, questionnaire, get('formName') ?? questionnaire.title);
    const rules = getRules();
    setRules([...rules, ...found.rules.filter(n => !rules.some(r => r.id === n.id))]);
    out.replaceChildren(...notes, h('ul', {}, ...questionnaire.item.flatMap(g => g.item ?? [g]).map(i => h('li', { textContent: i.text }))),
      h('p', { textContent: 'Draft, not reviewed. Rules were added to this form.' }),
      ...found.sources.map(s => h('p', {}, h('a', { href: s.url, textContent: s.source, target: '_blank', rel: 'noopener noreferrer' }))));
  }
  const pick = Object.entries(MEDICINES).map(([code, m]) => {
    const b = h('button', { textContent: `Add ${m.name} items` });
    b.onclick = () => add([code]);
    return b;
  });
  const fromData = data.resources.length ? [h('h3', { textContent: 'Active medicines in imported data' }), ...patientPicker(id => {
    const codes = activeMedicines(data.resources, id);
    const b = h('button', { textContent: 'Add items for active medicines' });
    b.onclick = () => add(codes);
    return [h('p', { textContent: codes.length ? `Active RxNorm codes: ${codes.join(', ')}` : 'No active medicines.' }), b];
  })] : [h('p', { textContent: 'Load synthetic data to use a patient’s active medicines.' })];
  main.append(...pick, ...fromData, out);
});

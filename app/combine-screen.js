// Combines forms for several conditions drafted in this tab, or demo forms.
import { mergeForms } from './merge.js';
import { EXAMPLES } from './examples.js';
import { compile } from './questionnaire.js';
import { get, set, h, onScreen } from './store.js';

onScreen('combine', main => {
  const drafted = Object.keys(sessionStorage).filter(k => k.startsWith('vcei.form.')).map(k => compile(get(k.slice(5))));
  const forms = [...drafted.map(f => [f.title, f]), ...Object.entries(EXAMPLES)];
  const boxes = forms.map(([name]) => h('input', { type: 'checkbox', value: name }));
  const status = h('p', { role: 'status' }), out = h('div');
  const go = h('button', { textContent: 'Merge selected forms' });
  go.onclick = () => {
    const chosen = forms.filter((f, i) => boxes[i].checked).map(f => f[1]);
    if (chosen.length < 2) { status.textContent = 'Choose at least two forms.'; return; }
    const { questionnaire, merged } = mergeForms(chosen);
    set('questionnaire', questionnaire); status.textContent = '';
    out.replaceChildren(h('h3', { textContent: questionnaire.title }),
      h('ul', {}, ...questionnaire.item.flatMap(g => g.item ?? [g]).map(i => h('li', { textContent: i.text }))),
      h('p', { textContent: `${merged.length} repeated questions merged by code.` }),
      h('ul', {}, ...merged.map(m => h('li', { textContent: `${m.text} (${m.from}) is asked once, as ${m.into}${m.unitDiffers ? '. UNITS DIFFER: check before use.' : ''}` }))));
  };
  main.append(...forms.map(([name], i) => h('label', {}, boxes[i], ` ${name}`)), go, status, out);
});

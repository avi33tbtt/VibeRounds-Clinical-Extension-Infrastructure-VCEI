// Combines forms for several conditions drafted in this tab, or demo forms.
import { mergeForms } from './merge.js';
import { mergeRules, resolve } from './conflicts.js';
import { evidenceLabel } from './rules.js';
import { EXAMPLES, EXAMPLE_RULES } from './examples.js';
import { compile } from './questionnaire.js';
import { get, set, h, onScreen } from './store.js';

onScreen('combine', main => {
  const drafted = Object.keys(sessionStorage).filter(k => k.startsWith('vcei.form.')).map(k => compile(get(k.slice(5))));
  const forms = [...drafted.map(f => [f.title, f]), ...Object.entries(EXAMPLES)];
  const boxes = forms.map(([name]) => h('input', { type: 'checkbox', value: name }));
  const status = h('p', { role: 'status' }), out = h('div');
  const go = h('button', { className: 'primary', textContent: 'Merge selected forms' });
  // Demo forms bring demo targets. Rules already written in this tab are compared with them.
  function targets(names) {
    const demo = new Set(Object.values(EXAMPLE_RULES).flat().map(r => JSON.stringify([r.code, r.op, r.value, r.unit])));
    const own = (get('rules') ?? []).filter(r => !demo.has(JSON.stringify([r.code, r.op, r.value, r.unit])));
    const sets = [{ name: 'Rules already in this tab', rules: own }, ...names.filter(n => EXAMPLE_RULES[n]).map(n => ({ name: n, rules: EXAMPLE_RULES[n] }))];
    const found = mergeRules(sets), choices = {}, said = h('p', { role: 'status' });
    if (!found.conflicts.length) { set('rules', resolve(found, {})); set('conflicts', 0); return []; }
    set('conflicts', found.conflicts.length); // nothing is packaged until the person chooses
    const save = h('button', { className: 'primary', textContent: 'Use chosen targets' });
    save.onclick = () => {
      try { set('rules', resolve(found, choices)); set('conflicts', 0); said.textContent = 'Targets saved.'; }
      catch (e) { said.textContent = e.message; }
    };
    return [h('h3', { textContent: 'Conflicting targets' }), ...found.conflicts.map(c => h('fieldset', {},
      h('legend', { textContent: `${c.options[0].rule.title} (${c.options[0].rule.code.code})` }),
      ...c.options.map((o, i) => {
        const radio = h('input', { type: 'radio', name: c.key });
        radio.onchange = () => { choices[c.key] = i; };
        return h('label', {}, radio, ` ${o.from}: ${o.rule.op} ${o.rule.value} ${o.rule.unit}. ${evidenceLabel(o.rule)}`);
      }))), save, said];
  }
  go.onclick = () => {
    const chosen = forms.filter((f, i) => boxes[i].checked).map(f => f[1]);
    if (chosen.length < 2) { status.textContent = 'Choose at least two forms.'; return; }
    const { questionnaire, merged } = mergeForms(chosen);
    set('questionnaire', questionnaire); set('formName', questionnaire.title); status.textContent = '';
    out.replaceChildren(h('h3', { textContent: questionnaire.title }),
      h('ul', {}, ...questionnaire.item.flatMap(g => g.item ?? [g]).map(i => h('li', { textContent: i.text }))),
      h('p', { textContent: `${merged.length} repeated questions merged by code.` }),
      h('ul', {}, ...merged.map(m => h('li', { textContent: `${m.text} (${m.from}) is asked once, as ${m.into}${m.unitDiffers ? '. UNITS DIFFER: check before use.' : ''}` }))),
      ...targets(forms.filter((f, i) => boxes[i].checked).map(f => f[0])));
  };
  main.append(...forms.map(([name], i) => h('label', {}, boxes[i], ` ${name}`)), go, status, out);
});

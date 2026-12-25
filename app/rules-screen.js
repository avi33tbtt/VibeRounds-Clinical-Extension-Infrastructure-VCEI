// Edits alert rules. They stay in this tab; no patient data is involved.
import { LEVELS, OPERATORS, evidenceLabel, toPlanDefinition } from './rules.js';
import { DM2_RULES } from './dm2-rules.js';
import { codings, SYSTEMS } from './codings.js';
import { getRules, setRules, currentForm } from './form-rules.js';
import { get, h, onScreen } from './store.js';

onScreen('rules', main => {
  const out = h('div'), status = h('p', { role: 'status' });
  const save = rules => {
    try { toPlanDefinition(rules, { id: 'draft', title: 'Draft rules' }); setRules(rules); status.textContent = ''; }
    catch (e) { status.textContent = `Not saved: ${e.message}`; }
    draw();
  };
  const demo = h('button', { textContent: 'Add DM2 demo rules' });
  demo.onclick = () => { const rules = getRules(); save([...rules, ...DM2_RULES.filter(d => !rules.some(r => r.id === d.id))]); };
  const add = h('button', { className: 'primary', textContent: 'Add rule' });
  add.onclick = () => save([...getRules(), { id: `rule-${Date.now()}`, title: 'New rule', code: { system: codings().lab, code: codings().lab === SYSTEMS.LOINC ? '4548-4' : '0' }, unit: '%', op: '>', value: 0, level: 'info', message: 'Describe the alert.' }]);

  function draw() {
    const rules = getRules();
    out.replaceChildren(...rules.map(rule => {
      const change = (apply, keepReview) => {
        apply();
        if (!keepReview && rule.evidence) rule.evidence.reviewedBy = null; // an edited rule needs review again
        save(rules);
      };
      const input = (label, value, apply, keepReview, props = {}) => {
        const el = h('input', { ...props, value: value ?? '' });
        el.onchange = () => change(() => apply(el.value), keepReview);
        return h('label', {}, label, el);
      };
      const select = (label, options, value, apply) => {
        const el = h('select', {}, ...options.map(o => h('option', { textContent: o })));
        el.value = value;
        el.onchange = () => change(() => apply(el.value));
        return h('label', {}, label, el);
      };
      const evidence = (key, v) => { rule.evidence = { source: null, reviewedBy: null, ...rule.evidence, [key]: v.trim() || null }; };
      const remove = h('button', { textContent: 'Remove rule' });
      remove.onclick = () => save(rules.filter(r => r !== rule));
      return h('fieldset', {}, h('legend', { textContent: rule.title }),
        h('p', { className: 'evidence', textContent: evidenceLabel(rule) }),
        input('Title', rule.title, v => { rule.title = v; }),
        input('Code system', rule.code.system, v => { rule.code = { ...rule.code, system: v.trim() }; }),
        input('Code', rule.code.code, v => { rule.code = { ...rule.code, code: v.trim() }; }),
        input('Unit (UCUM)', rule.unit, v => { rule.unit = v.trim(); }),
        select('Compare', OPERATORS, rule.op, v => { rule.op = v; }),
        input('Value', rule.value, v => { rule.value = v.trim() === '' ? NaN : Number(v); }, false, { inputMode: 'decimal' }),
        select('Level', LEVELS, rule.level, v => { rule.level = v; }),
        input('Message', rule.message, v => { rule.message = v; }),
        input('Source', rule.evidence?.source, v => evidence('source', v)),
        input('Reviewed by', rule.evidence?.reviewedBy, v => evidence('reviewedBy', v), true),
        remove);
    }));
  }
  const owner = currentForm() ? `Rules for the form: ${get('formName')}.` : 'No form is open. These rules are not part of any form.';
  main.append(h('p', { textContent: owner }), h('p', { textContent: 'Only critical alerts should interrupt. Demo thresholds are not clinical advice.' }), demo, add, status, out);
  draw();
});

import { askJson } from './llm.js';
import { load } from './settings.js';
import { KINDS, codings, codingPrompt, applyKind, withDefaults } from './codings.js';
import { trends } from './trends.js';
import { FORM, TYPES, withIds, compile } from './questionnaire.js';
import { verify, keyOf } from './terminology.js';
import { openForm, getRules, setRules } from './form-rules.js';
import { lockedActions } from './market-open.js';
import { guideBar } from './guide-bar.js';
import { ruleQuestions, askForRules, checkSuggestions, applyRules, isApplied } from './suggest-rules.js';
import { DRAFT_LABEL, LEVELS, evidenceLabel } from './rules.js';
import { get, set, drop, h, busy, onScreen } from './store.js';

onScreen('form', main => {
  const context = get('context'), selected = get('selected');
  // A form opened from the Marketplace needs no context or map, and is never redrafted.
  const opened = selected?.audience === 'market' ? get(`base.${selected.name}`) : null;
  if (!opened && (!context?.confirmed || !selected)) return main.append(h('p', {}, 'Open a form from the ', h('a', { href: '#map', textContent: 'map' }), ' first.'),
    h('p', {}, 'Saved analytics can be published without a form on ', h('a', { href: '#analytics', textContent: 'Analytics and publish' }), '.'));
  const key = opened ? selected.name : `form.${selected.audience}.${selected.name}`;
  const status = h('p', { role: 'status' }), out = h('div');
  const go = h('button', { className: 'primary', textContent: get(key) ? 'Draft again (replaces edits)' : 'Draft this form' });

  const frame = h('iframe', { src: 'preview.html', title: 'Form preview' });
  const charts = h('div');
  const preview = () => {
    frame.contentWindow?.postMessage(get('questionnaire'), location.origin);
    charts.replaceChildren(...trends(get('questionnaire')));
  };
  frame.onload = preview;

  // The model's answer is kept as it came and checked against the form each time it is shown.
  // Ticks and edits are kept while this screen is open. Nothing is ticked to begin with.
  const suggested = h('div'), onForm = h('div'), said = h('p', { role: 'status' }), edits = new Map();
  const showRules = () => {
    const rules = getRules(key);
    onForm.replaceChildren(h('h4', { textContent: 'Rules on this form' }), rules.length
      ? h('ul', {}, ...rules.map(r => h('li', { textContent: `${r.title}: ${r.code.code} ${r.op} ${r.value} ${r.unit} (${r.level}). ${r.message} ${evidenceLabel(r)}.` })))
      : h('p', { textContent: 'None.' }), h('p', {}, h('a', { href: '#rules', textContent: 'Edit on the Rules screen' })));
  };
  let shown;
  const itemsHead = h('h3', { textContent: 'Items', tabIndex: -1 }), rulesHead = h('h3', { textContent: 'Rules', tabIndex: -1 });
  const guide = guideBar(key, { draft: itemsHead, rules: rulesHead }, () => draw(shown));
  const showSuggested = spec => {
    showRules(); guide.refresh();
    const raw = get(`suggested.${key}`);
    if (!raw) return suggested.replaceChildren();
    const { rules, dropped } = checkSuggestions(raw, ruleQuestions(spec));
    const rows = rules.map(r => {
      const edit = edits.get(r.id) ?? edits.set(r.id, { ticked: false, value: String(r.value), level: r.level, message: r.message }).get(r.id);
      const asEdited = () => ({ ...r, value: edit.value.trim() === '' ? NaN : Number(edit.value), level: edit.level, message: edit.message });
      const tick = h('input', { type: 'checkbox' });
      const state = () => {
        const applied = isApplied(getRules(key), asEdited());
        tick.disabled = applied; tick.checked = !applied && edit.ticked;
        use.lastChild.textContent = applied ? ' Already on the form' : ' Use this rule';
      };
      const use = h('label', {}, tick, ' Use this rule');
      tick.onchange = () => { edit.ticked = tick.checked; };
      const value = h('input', { value: edit.value, inputMode: 'decimal' });
      const level = h('select', {}, ...LEVELS.map(textContent => h('option', { textContent })));
      level.value = edit.level;
      const message = h('input', { value: edit.message });
      for (const [el, name] of [[value, 'value'], [level, 'level'], [message, 'message']]) el.oninput = () => { edit[name] = el.value; state(); };
      state();
      return { edit, tick, asEdited, el: h('fieldset', {}, h('legend', { textContent: r.title }),
        h('p', { textContent: `${r.code.code} ${r.op} value, in ${r.unit}. ${DRAFT_LABEL}.` }), use,
        h('label', {}, 'Value', value), h('label', {}, 'Level', level), h('label', {}, 'Message', message)) };
    });
    const apply = h('button', { className: 'primary', textContent: 'Apply selected' });
    apply.onclick = () => {
      const picked = rows.filter(x => x.tick.checked);
      if (!picked.length) { said.textContent = 'Tick at least one rule.'; return; }
      try {
        const before = getRules(key), after = applyRules(before, picked.map(x => x.asEdited()));
        setRules(after, key);
        picked.forEach(x => { x.edit.ticked = false; });
        said.textContent = `Rules added: ${after.length - before.length}. They stay drafts until each has a source and a reviewer.`;
        showSuggested(spec);
      } catch (e) { said.textContent = `Nothing applied. ${e.message}`; }
    };
    suggested.replaceChildren(
      h('p', { textContent: rules.length ? 'Tick the rules to use. Ticking is not a clinical review.' : 'No usable suggestion.' }),
      ...rows.map(x => x.el), ...(rows.length ? [apply] : []),
      ...(dropped.length ? [h('p', { textContent: 'Dropped:' }), h('ul', {}, ...dropped.map(textContent => h('li', { textContent })))] : []));
  };

  function draw(spec) {
    shown = spec;
    const save = () => { set(key, spec); openForm(key, compile(spec), opened ? spec.title : selected.name); preview(); showSuggested(spec); };
    const field = (label, target, name, props = {}) => {
      const input = h(props.rows ? 'textarea' : 'input', { ...props, value: target[name] ?? '' });
      input.onchange = () => { target[name] = input.value; save(); if (name === 'code' || name === 'system') draw(spec); };
      return h('label', {}, label, input);
    };
    const button = (textContent, action) => {
      const b = h('button', { textContent });
      b.onclick = () => { action(); save(); draw(spec); };
      return b;
    };
    const codeStatus = x => {
      const r = get('codes')?.[keyOf({ system: x.system ?? '', code: x.code ?? '' })];
      return h('p', { textContent: r?.status === 'verified' ? `Code verified${r.display ? `: ${r.display}` : ''}` : r?.status === 'false' ? 'FALSE CODE: not found. Publishing is blocked.' : 'Code not verified. Publishing is blocked.' });
    };
    const check = h('button', { textContent: 'Verify codes' });
    check.onclick = () => busy(check, status, async () => {
      const results = get('codes') ?? {};
      for (const g of spec.groups) for (const x of g.items) if (x.system?.trim() && x.code?.trim()) results[keyOf(x)] = await verify(x);
      set('codes', results); draw(spec);
    });
    const item = (g, x) => {
      const remove = button('Remove', () => g.items.splice(g.items.indexOf(x), 1));
      if (x.locked) return h('fieldset', {}, h('p', { textContent: `${x.text || x.id} (${x.type}). Studio cannot edit this; it is kept unchanged.` }), remove);
      const type = h('select', {}, ...TYPES.map(t => h('option', { textContent: t })));
      type.value = x.type;
      type.onchange = () => { x.type = type.value; save(); draw(spec); };
      const options = { options: (x.options ?? []).join('\n') };
      const choices = field('Options, one per line', options, 'options', { rows: 3 });
      choices.addEventListener('change', () => { x.options = options.options.split('\n'); save(); });
      const chartSelect = h('select', {}, h('option', { value: 'none', textContent: 'none' }), h('option', { value: 'trend', textContent: 'trend' }));
      chartSelect.value = x.chart ?? 'trend';
      chartSelect.onchange = () => { x.chart = chartSelect.value; save(); };
      const kind = h('select', {}, ...Object.entries(KINDS).map(([value, textContent]) => h('option', { value, textContent })));
      kind.value = x.kind ?? 'other';
      kind.onchange = () => { applyKind(x, kind.value); save(); draw(spec); };
      const question = field('Question', x, 'text');
      question.querySelector('input').setAttribute('aria-label', 'Question');
      return h('fieldset', {}, question, ...(x.fixed ? [h('p', { textContent: 'Coded choices, kept unchanged.' })] : [h('label', {}, 'Type', type)]), h('label', {}, 'Kind', kind),
        ...(x.type === 'decimal' || x.type === 'integer' ? [field('Unit (UCUM)', x, 'unit'), h('label', {}, 'Chart', chartSelect)] : []),
        ...(x.type === 'choice' && !x.fixed ? [choices] : []),
        field('Code system', x, 'system'), field('Code', x, 'code'),
        ...(x.system?.trim() || x.code?.trim() ? [codeStatus(x)] : []),
        remove);
    };
    const suggest = h('button', { textContent: 'Suggest rules' });
    suggest.onclick = () => busy(suggest, status, async () => {
      set(`suggested.${key}`, await askForRules(load(), opened ? opened.context ?? { title: spec.title } : context, ruleQuestions(spec)));
      edits.clear(); said.textContent = '';
      showSuggested(spec);
    });
    save();
    const kept = lockedActions(opened?.plan);
    const about = opened ? [h('p', { textContent: `Opened from the Marketplace: ${opened.manifest.id}, version ${opened.manifest.version}. Download on Analytics and publish; publishing a new version is not built yet.` }),
      ...(opened.context ? [h('p', { textContent: `Context from its linked analytics, not confirmed: ${opened.context.title} (${opened.context.codes.map(c => `${c.system} ${c.code}`).join(', ')}).` })] : []),
      ...(kept.length ? [h('p', { textContent: `Rules Studio cannot edit, kept unchanged: ${kept.map(a => a.title || a.id).join(', ')}.` })] : [])]
      : [h('p', { textContent: 'LLM draft. Codes and units are not verified.' }), guide.el];
    out.replaceChildren(...about, h('h3', { textContent: 'Preview' }), frame, h('h3', { textContent: 'Trend charts' }), charts,
      rulesHead, onForm, suggest, suggested, said,
      itemsHead, check, field('Form title', spec, 'title'),
      ...spec.groups.flatMap(g => g.bare ? g.items.map(x => item(g, x)) : [field('Group title', g, 'title'), ...g.items.map(x => item(g, x)),
        button('Add question', () => g.items.push({ id: `q${++spec.next}`, text: 'New question', type: 'string', kind: 'other', system: codings().other }))]));
  }
  const generate = () => busy(go, status, async () => {
    const spec = await askJson(load(), `Form "${selected.name}" (${selected.audience === 'emr' ? 'for clinicians in an EMR' : 'for the patient at home'}). Purpose: ${selected.reason}. Context: ${JSON.stringify(context)}. At most 20 items. Units in UCUM. ${codingPrompt()} Codes only where confident.`, FORM);
    drop(`suggested.${key}`); edits.clear(); said.textContent = ''; // they belonged to the replaced draft
    draw(withIds(withDefaults(spec)));
  });
  go.onclick = generate;
  main.append(h('p', { textContent: opened ? `${get(key).title} (FHIR)` : `${selected.name} (${selected.audience.toUpperCase()})` }), ...(opened ? [] : [go]), status, out);
  get(key) ? draw(get(key)) : generate();
});

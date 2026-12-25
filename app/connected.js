// Analytics and publish > Connected analytics: choose what goes with the form, and see what will be left out.
import { CASE_PARTS } from './export-case.js';
import { draftPackage } from './draft.js';
import { getConnected, setConnected } from './form-rules.js';
import { h, onScreen } from './store.js';

onScreen('analytics', main => {
  const chosen = getConnected(), notes = h('div', { role: 'status' });
  const box = (text, checked) => { const input = h('input', { type: 'checkbox', checked }); return { input, label: h('label', {}, input, ` ${text}`) }; };
  const cases = box('Connected case analytics (the latest values of the form’s labs are always included)', chosen.case !== false);
  const parts = CASE_PARTS.map(p => ({ id: p.id, ...box(p.title, !Array.isArray(chosen.case) || chosen.case.includes(p.id)) }));
  const cohort = box('Connected cohort analytics (overview)', chosen.cohort !== false);
  const save = async () => {
    setConnected({ ...getConnected(), case: cases.input.checked && parts.filter(p => p.input.checked).map(p => p.id), cohort: cohort.input.checked });
    parts.forEach(p => { p.input.disabled = !cases.input.checked; });
    try {
      const { manifest, notes: left } = await draftPackage();
      notes.replaceChildren(h('p', { textContent: `Links in this package: ${Object.keys(manifest.links ?? {}).join(' and ') || 'none'}.` }), ...left.map(n => h('p', { textContent: n })));
    } catch (e) { notes.replaceChildren(h('p', { textContent: e.message })); }
  };
  for (const c of [cases, ...parts, cohort]) c.input.onchange = save;
  main.append(h('h3', { textContent: 'Connected analytics' }), h('div', {}, cases.label), h('div', {}, ...parts.map(p => h('div', {}, p.label))), h('div', {}, cohort.label), notes);
  save();
});

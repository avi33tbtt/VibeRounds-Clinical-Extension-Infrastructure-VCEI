// The Marketplace screen: Sync lists the published forms. The list is kept until the page is closed.
import { readForms } from './market-read.js';
import { toSpec, editableRules, contextOf } from './market-open.js';
import { compile } from './questionnaire.js';
import { openForm, setRules, setConflicts } from './form-rules.js';
import { get, set, h, busy, onScreen } from './store.js';

let synced;

// Keeps what was published beside the editable draft, then shows it on the Form screen.
function edit(form, again) {
  const id = `market.fhir.${form.id}`;
  if (again || !get(id)) {
    const { manifest, questionnaire, rules: plan, text, linked } = form.content;
    set(`base.${id}`, { manifest, plan, text, context: contextOf(linked, form.title) });
    set(id, toSpec(questionnaire));
    setRules(editableRules(plan), id); setConflicts(0, id);
  }
  openForm(id, compile(get(id)), form.title);
  set('selected', { audience: 'market', name: id });
  location.hash = 'form';
}

function actions(form) {
  if (form.kind !== 'fhir') return []; // EMR forms cannot be opened yet
  const button = (textContent, again) => {
    const b = h('button', { textContent });
    b.onclick = () => edit(form, again);
    return b;
  };
  return [h('br'), ...(get(`market.fhir.${form.id}`)
    ? [button('Continue editing', false), button('Open again (replaces edits)', true)] : [button('Open', true)])];
}

onScreen('marketplace', main => {
  const status = h('p', { role: 'status' }), out = h('div');
  const go = h('button', { className: 'primary', textContent: 'Sync' });
  const draw = () => {
    if (!synced) return out.replaceChildren();
    const list = kind => {
      const forms = synced.forms.filter(f => f.kind === kind);
      return forms.length ? h('ul', {}, ...forms.map(f => h('li', {}, h('strong', { textContent: f.title }), h('br'),
        h('small', { textContent: `${f.id}; version ${f.version}; ${f.status}; rules: ${f.rules}` }), ...actions(f)))) : h('p', { textContent: 'None published.' });
    };
    out.replaceChildren(h('p', { textContent: `Read at ${synced.at}. Checksums match; they do not show who published a file or that it is safe.` }),
      h('h3', { textContent: 'FHIR forms' }), list('fhir'), h('h3', { textContent: 'EMR forms' }), list('emr'));
  };
  go.onclick = () => busy(go, status, async () => {
    synced = undefined; draw();
    synced = { forms: await readForms(), at: new Date().toLocaleTimeString() };
    draw();
  });
  main.append(go, status, out);
  draw();
});

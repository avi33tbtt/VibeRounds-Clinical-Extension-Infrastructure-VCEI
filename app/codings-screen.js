// The Settings section for default code systems.
import { SYSTEMS, KINDS, codings, saveCodings, resetCodings } from './codings.js';
import { h } from './store.js';

document.addEventListener('screen', ({ detail: { id, main } }) => {
  if (id !== 'settings') return;
  const status = h('p', { role: 'status' }), box = h('div');
  const save = h('button', { className: 'primary', textContent: 'Save code systems' }), reset = h('button', { textContent: 'Restore defaults' });
  let inputs;
  const draw = () => {
    const now = codings();
    inputs = Object.fromEntries(Object.keys(KINDS).map(k => [k, h('input', { value: now[k], spellcheck: false })]));
    for (const input of Object.values(inputs)) input.setAttribute('list', 'systems');
    box.replaceChildren(...Object.entries(KINDS).map(([k, label]) => h('label', {}, `${label} code system`, inputs[k])));
  };
  save.onclick = () => {
    try { saveCodings(Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.value.trim()]))); draw(); status.textContent = 'Code systems saved. They apply to new drafts and items.'; }
    catch { status.textContent = 'This browser blocked storage.'; }
  };
  reset.onclick = () => { resetCodings(); draw(); status.textContent = 'Defaults restored.'; };
  main.append(h('h3', { textContent: 'Default code systems' }), h('p', { textContent: 'Pick from the list or type another system address. Codes in other systems may not be checkable or exportable.' }),
    h('datalist', { id: 'systems' }, ...Object.entries(SYSTEMS).map(([label, value]) => h('option', { value, label }))), box, save, reset, status);
  draw();
});

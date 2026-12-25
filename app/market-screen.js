// The Marketplace screen: Sync lists the published forms. The list is kept until the page is closed.
import { readForms } from './market-read.js';
import { h, busy, onScreen } from './store.js';

let synced;

onScreen('marketplace', main => {
  const status = h('p', { role: 'status' }), out = h('div');
  const go = h('button', { className: 'primary', textContent: 'Sync' });
  const draw = () => {
    if (!synced) return out.replaceChildren();
    const list = kind => {
      const forms = synced.forms.filter(f => f.kind === kind);
      return forms.length ? h('ul', {}, ...forms.map(f => h('li', {}, h('strong', { textContent: f.title }), h('br'),
        h('small', { textContent: `${f.id}; version ${f.version}; ${f.status}; rules: ${f.rules}` })))) : h('p', { textContent: 'None published.' });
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

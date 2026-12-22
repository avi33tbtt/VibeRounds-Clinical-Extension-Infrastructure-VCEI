import { codesIn, blockers, verify, keyOf } from './terminology.js';
import { get, set, h, busy, onScreen } from './store.js';

const specs = () => Object.keys(sessionStorage).filter(k => k.startsWith('vcei.form.')).map(k => get(k.slice(5)));

onScreen('publish', main => {
  const status = h('p', { role: 'status' }), out = h('div');
  const go = h('button', { textContent: 'Verify all codes' });
  const draw = () => {
    const codes = codesIn(get('context'), specs()), bad = blockers(codes, get('codes'));
    out.replaceChildren(
      h('p', { textContent: !codes.length ? 'No codes to publish yet.' : bad.length ? `Publishing is blocked: ${bad.length} of ${codes.length} codes are not verified.` : `All ${codes.length} codes verified.` }),
      h('ul', {}, ...bad.map(c => h('li', { textContent: `${c.where}: ${c.code || '(no code)'} is ${c.status === 'false' ? 'FALSE (not found)' : 'unverified'}` }))));
  };
  go.onclick = () => busy(go, status, async () => {
    const results = get('codes') ?? {};
    for (const c of codesIn(get('context'), specs())) results[keyOf(c)] = await verify(c);
    set('codes', results); draw();
  });
  main.append(go, status, out, h('p', { textContent: 'Publishing is blocked until every code is verified. A download is always a draft.' }));
  draw();
});

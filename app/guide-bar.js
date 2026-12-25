// The guided steps bar on the Form screen. guide.js decides the states; this draws them.
import { guideSteps } from './guide.js';
import { draftPackage, publishCodes, publishDraft } from './draft.js';
import { blockers, verify, keyOf } from './terminology.js';
import { getRules, getConnected, setConnected } from './form-rules.js';
import { get, set, h, busy } from './store.js';

const WORDS = { done: 'Done', todo: 'To do', blocked: 'Blocked', skipped: 'Skipped' };

// goTo: { draft, rules } are the places on the Form screen. verified() is called after codes are checked.
export function guideBar(key, goTo, verified) {
  const el = h('section', { className: 'guide' });
  // The token stays in this input only. It is never stored.
  const token = h('input', { id: 'guide-token', type: 'password', autocomplete: 'off' });
  const said = h('p', { role: 'status' });
  const jump = target => { target.scrollIntoView({ block: 'center' }); target.focus({ preventScroll: true }); };
  const state = () => get(`guide.${key}`) ?? {};
  const decide = (id, choice) => {
    set(`guide.${key}`, { ...state(), [id]: choice });
    if (id !== 'rules') {
      const connected = getConnected(key);
      // Left out means all parts; a list of parts chosen on the Analytics screen is kept.
      if (choice === 'skip') connected[id] = false;
      else if (connected[id] === false) delete connected[id];
      setConnected(connected, key);
    }
    refresh();
  };
  const button = (textContent, action, props = {}) => {
    const b = h('button', { textContent, ...props });
    b.onclick = () => action(b);
    return b;
  };

  let turn = 0;
  async function refresh() {
    const mine = ++turn, codes = publishCodes();
    let built = {}, problem = '';
    try { built = await draftPackage(); } catch (e) { problem = e.message; }
    if (mine !== turn) return; // a newer change is being drawn
    const { pr } = state(), signature = JSON.stringify(built.manifest ?? null);
    const { steps, next } = guideSteps({ rules: getRules(key).length, decided: state(), connected: getConnected(key),
      links: built.manifest?.links, notes: built.notes, codes: codes.length, bad: blockers(codes, get('codes')),
      pr, current: pr?.signature === signature, problem });
    const link = () => h('a', { href: pr.url, textContent: `Pull request #${pr.number}`, target: '_blank', rel: 'noopener noreferrer' });
    const places = {};
    const controls = s => {
      if (s.id === 'draft') return [button('Edit questions', () => jump(goTo.draft))];
      if (s.id === 'rules') return [button('Go to rules', () => jump(goTo.rules)),
        ...(s.state === 'todo' ? [button('Skip rules', () => decide('rules', 'skip'))] : [])];
      if (s.id === 'case' || s.id === 'cohort') return [
        ...(s.state === 'todo' || s.state === 'skipped' ? [button(`Include ${s.id} analytics`, () => decide(s.id, 'include'))] : []),
        ...(s.state !== 'skipped' ? [button(`Skip ${s.id} analytics`, () => decide(s.id, 'skip'))] : []),
        h('a', { href: '#analytics', textContent: 'Details' })];
      if (s.id === 'codes') return s.state === 'done' || !codes.length ? [] : [button('Verify all codes', b => busy(b, said, async () => {
        const results = get('codes') ?? {};
        for (const c of publishCodes()) results[keyOf(c)] = await verify(c);
        set('codes', results); verified();
      }))];
      if (s.id === 'publish') {
        if (s.state === 'done') return [link()];
        const publish = button('Publish draft', b => busy(b, said, async () => {
          const made = await publishDraft({ token: token.value });
          token.value = '';
          set(`guide.${key}`, { ...state(), pr: { url: made.url, number: made.number, signature: JSON.stringify(made.manifest) } });
          await refresh();
        }), { className: 'primary' });
        publish.disabled = s.state === 'blocked';
        return [h('label', { htmlFor: 'guide-token', textContent: 'Your fine-grained GitHub token (Contents and Pull requests: write)' }), token, publish];
      }
      return s.state === 'todo' ? [link()] : [];
    };
    const list = steps.map(s => {
      const row = h('li', { tabIndex: -1 }, h('strong', { textContent: s.title }), ' ',
        h('span', { className: `state ${s.state}`, textContent: s.id === next ? `Next · ${WORDS[s.state]}` : WORDS[s.state] }),
        h('p', { textContent: s.note }), ...controls(s));
      row.dataset.step = s.id;
      if (s.id === next) row.setAttribute('aria-current', 'step');
      places[s.id] = row;
      return row;
    });
    const title = steps.find(s => s.id === next)?.title;
    el.replaceChildren(h('h3', { textContent: 'Steps' }),
      ...(next ? [button(`Next: ${title}`, () => next === 'rules' ? jump(goTo.rules) : jump(places[next]), { className: 'primary' })] : []),
      h('ol', {}, ...list), said);
  }
  return { el, refresh };
}

// The guided steps bar on the Form screen. guide.js decides the states; this draws them.
import { guideSteps } from './guide.js';
import { draftPackage, previewAnalytics, publishCodes, publishDraft } from './draft.js';
import { blockers, verify, keyOf } from './terminology.js';
import { CASE_PARTS } from './export-case.js';
import { analyticsPicker } from './analytics-picker.js';
import { publishable } from './publish-analytics.js';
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

  // Scopes whose panel is open. Title and part choices are kept with the form, so publishing uses them.
  const open = new Set();
  function panel(id, view) {
    const connected = getConnected(key), skipped = connected[id] === false;
    const box = h('div', { className: 'analytics-panel' });
    if (view.error) {
      box.append(h('p', { textContent: `No ${id} files can be made: ${view.error}` }));
      return box;
    }
    const title = h('input', { id: `guide-${id}-title`, value: connected[`${id}Title`] ?? view.title, maxLength: 100 });
    title.oninput = () => setConnected({ ...getConnected(key), [`${id}Title`]: title.value }, key);
    // Redrawn only after a publish, to ask for a new one; redrawing on every edit would swallow the next click.
    title.onchange = () => { if (state().pr || !title.value.trim()) refresh(); };
    box.append(h('label', {}, 'Title', title));
    if (id === 'case') {
      const boxes = CASE_PARTS.map(p => {
        const input = h('input', { id: `guide-part-${p.id}`, type: 'checkbox', value: p.id, disabled: skipped,
          checked: !Array.isArray(connected.case) || connected.case.includes(p.id) });
        input.onchange = () => {
          setConnected({ ...getConnected(key), case: boxes.filter(b => b.input.checked).map(b => b.input.value) }, key);
          refresh();
        };
        return { input, el: h('label', {}, input, ` ${p.title}`) };
      });
      box.append(h('fieldset', {}, h('legend', { textContent: skipped ? 'Parts (include case analytics to choose)' : 'Parts' }),
        ...boxes.map(b => b.el), h('p', { textContent: 'The latest values of the form’s labs are always included.' })));
    }
    const list = items => h('ul', {}, ...items.map(textContent => h('li', { textContent })));
    box.append(h('h4', { textContent: 'Preview' }), h('p', { textContent: `Shows: ${view.parts.join(', ')}.` }),
      list(view.labs.map(l => `${l.name.replaceAll('_', ' ')} (${l.unit}, LOINC ${l.loinc})`)),
      h('h4', { textContent: 'Left out' }),
      view.skipped.length ? list(view.skipped.map(s => `${s.text}: ${s.why}.`)) : h('p', { textContent: 'No question is left out.' }),
      h('p', { textContent: 'Draft. No thresholds or goals. Not clinician reviewed.' }));
    return box;
  }

  let turn = 0;
  async function refresh() {
    const mine = ++turn, codes = publishCodes();
    let built = {}, problem = '';
    try { built = await draftPackage(); } catch (e) { problem = e.message; }
    const views = {};
    for (const id of open) views[id] = await previewAnalytics(id);
    if (mine !== turn) return; // a newer change is being drawn
    const { pr } = state(), signature = JSON.stringify([built.manifest ?? null, publishable(get('items'))]);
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
        button(open.has(s.id) ? `Close ${s.id} analytics` : `${s.state === 'done' ? 'Edit' : 'Create'} ${s.id} analytics`,
          () => { if (!open.delete(s.id)) open.add(s.id); refresh(); }, { id: `guide-open-${s.id}` }),
        ...(s.state === 'todo' || s.state === 'skipped' ? [button(`Include ${s.id} analytics`, () => decide(s.id, 'include'))] : []),
        ...(s.state !== 'skipped' ? [button(`Skip ${s.id} analytics`, () => decide(s.id, 'skip'))] : []),
        ...(views[s.id] ? [panel(s.id, views[s.id])] : [])];
      if (s.id === 'codes') return s.state === 'done' || !codes.length ? [] : [button('Verify all codes', b => busy(b, said, async () => {
        const results = get('codes') ?? {};
        for (const c of publishCodes()) results[keyOf(c)] = await verify(c);
        set('codes', results); verified();
      }))];
      if (s.id === 'publish') {
        if (s.state === 'done') return [link(), analyticsPicker('guide', refresh)];
        const publish = button('Publish draft', b => busy(b, said, async () => {
          const made = await publishDraft({ token: token.value });
          token.value = '';
          set(`guide.${key}`, { ...state(), pr: { url: made.url, number: made.number, signature: JSON.stringify([made.manifest, made.analytics]) } });
          await refresh();
        }), { className: 'primary' });
        publish.disabled = s.state === 'blocked';
        return [analyticsPicker('guide', refresh), h('label', { htmlFor: 'guide-token', textContent: 'Your fine-grained GitHub token (Contents and Pull requests: write)' }), token, publish];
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
    const focused = el.contains(document.activeElement) ? document.activeElement.id : '';
    el.replaceChildren(h('h3', { textContent: 'Steps' }),
      ...(next ? [button(`Next: ${title}`, () => next === 'rules' ? jump(goTo.rules) : jump(places[next]), { className: 'primary' })] : []),
      h('ol', {}, ...list), said);
    if (focused) el.querySelector(`#${focused}`)?.focus({ preventScroll: true });
  }
  return { el, refresh };
}

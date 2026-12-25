import { MARKETPLACE } from './github-pr.js';
import { publishCodes, publishDraft } from './draft.js';
import { analyticsPicker } from './analytics-picker.js';
import { blockers, verify, keyOf } from './terminology.js';
import { get, set, h, busy, onScreen } from './store.js';

onScreen('analytics', main => {
  const status = h('p', { role: 'status' }), out = h('div');
  const go = h('button', { textContent: 'Verify all codes' });
  const draw = () => {
    const codes = publishCodes(), bad = blockers(codes, get('codes'));
    out.replaceChildren(
      h('p', { textContent: !codes.length ? 'No codes to publish yet.' : bad.length ? `Publishing is blocked: ${bad.length} of ${codes.length} codes are not verified.` : `All ${codes.length} codes verified.` }),
      h('ul', {}, ...bad.map(c => h('li', { textContent: `${c.where}: ${c.code || '(no code)'} is ${c.status === 'false' ? 'FALSE (not found)' : 'unverified'}` }))));
  };
  go.onclick = () => busy(go, status, async () => {
    const results = get('codes') ?? {};
    for (const c of publishCodes()) results[keyOf(c)] = await verify(c);
    set('codes', results); draw();
  });
  main.append(go, status, out, h('p', { textContent: 'Publishing is blocked until every code is verified. A download is always a draft.' }));
  draw();

  // The token stays in this input only. It is never stored.
  const repo = h('input', { id: 'repo', value: MARKETPLACE });
  const token = h('input', { id: 'token', type: 'password', autocomplete: 'off' });
  const open = h('button', { className: 'primary', textContent: 'Publish draft' });
  const said = h('p', { role: 'status' }), link = h('p');
  open.onclick = () => busy(open, said, async () => {
    link.replaceChildren();
    const pr = await publishDraft({ token: token.value, repo: repo.value.trim() });
    token.value = '';
    link.append(h('a', { href: pr.url, textContent: `Pull request #${pr.number}`, target: '_blank', rel: 'noopener noreferrer' }),
      h('ol', {}, ...(!pr.manifest ? ['Review and merge the pull request. The apps cannot see it before that.',
        'In the Case or Cohort app, sync the Marketplace to get the analytics.'] : ['Review and merge the pull request. The apps cannot see it before that.',
        'In the Case or Cohort app, sync the Marketplace and install the form. Its connected analytics install with it.',
        'Case app: open a case, then Clinical forms. Cohort app: Analytics, then Forms and connected analytics.']).map(t => h('li', { textContent: t }))));
  });
  main.append(h('h3', { textContent: 'Publish draft' }),
    h('p', { textContent: 'Publishes the open form, if there is one, and the ticked analytics.' }),
    h('label', { htmlFor: 'repo', textContent: 'Marketplace repository' }), repo,
    h('label', { htmlFor: 'token', textContent: 'Your fine-grained GitHub token (Contents and Pull requests: write)' }), token,
    analyticsPicker('publish'), open, said, link);
});

// The package drafted from the open form, and publishing it with the ticked analytics, or those alone. Used by the Form and the Analytics screens.
import { buildPackage, connectedAnalytics } from './package-build.js';
import { fromContext } from './export-case.js';
import { openPullRequest, MARKETPLACE } from './github-pr.js';
import { codesIn, blockers } from './terminology.js';
import { packageOpened } from './market-open.js';
import { getRules, getConflicts, getConnected, currentForm } from './form-rules.js';
import { publishable } from './publish-analytics.js';
import { get } from './store.js';

function openDraft() {
  const context = get('context'), questionnaire = get('questionnaire');
  if (!context?.confirmed) throw new Error('Confirm a context first.');
  const options = fromContext(context, get('formName') ?? questionnaire?.title);
  return { questionnaire, options };
}

// What one scope would hold for the open form, whether or not it is included: { title, parts, labs, skipped } or { error }.
export async function previewAnalytics(scope) {
  try {
    const { questionnaire, options } = openDraft(), connected = getConnected();
    // A skipped scope is previewed with all its parts, which is what including it again gives.
    const made = await connectedAnalytics(scope, questionnaire, options, connected[scope] === false ? { ...connected, [scope]: true } : connected);
    return scope === 'case'
      ? { title: made.pathway.title, parts: made.pathway.layout.map(p => p.title), labs: made.profile.analytic.labs, skipped: made.skipped }
      : { title: made.module.title, parts: made.module.analytics, labs: made.module.labs, skipped: made.skipped };
  } catch (e) { return { error: e.message }; }
}

// True while the current form is one opened from the Marketplace.
export const isOpened = () => currentForm().startsWith('market.');

export async function draftPackage() {
  if (isOpened()) return packageOpened(get(`base.${currentForm()}`), get(currentForm()), getRules());
  if (get('context')?.confirmed && getConflicts()) throw new Error('Choose between the conflicting targets on the Combine screen first.');
  const { questionnaire, options } = openDraft();
  return buildPackage({ id: options.key, questionnaire, rules: getRules(), options, connected: getConnected() });
}

// Every code that must be verified before publishing: the context and all forms drafted in this tab.
export const publishCodes = () => codesIn(get('context'),
  Object.keys(sessionStorage).filter(k => k.startsWith('vcei.form.')).map(k => get(k.slice(5))));

export async function publishDraft({ token, repo = MARKETPLACE }, fetcher) {
  if (isOpened()) throw new Error('Publishing a new version of an opened form is not built yet. Download it instead.');
  const analytics = publishable(get('items'));
  if (!get('questionnaire') && !analytics.length) throw new Error('Draft a form or tick at least one saved analytic.');
  const codes = publishCodes();
  if (!codes.length || blockers(codes, get('codes')).length) throw new Error('Verify every code first.');
  const { manifest, files } = get('questionnaire') ? await draftPackage() : {};
  return { ...await openPullRequest({ token, repo, manifest, files, analytics }, fetcher), manifest, analytics };
}

// The package drafted from the open form, and publishing it. Used by the Form and the Analytics screens.
import { buildPackage } from './package-build.js';
import { fromContext } from './export-case.js';
import { openPullRequest, MARKETPLACE } from './github-pr.js';
import { codesIn, blockers } from './terminology.js';
import { getRules, getConflicts, getConnected } from './form-rules.js';
import { get } from './store.js';

export async function draftPackage() {
  const context = get('context'), questionnaire = get('questionnaire');
  if (!context?.confirmed) throw new Error('Confirm a context first.');
  if (getConflicts()) throw new Error('Choose between the conflicting targets on the Combine screen first.');
  const options = fromContext(context, get('formName') ?? questionnaire?.title);
  return buildPackage({ id: options.key, questionnaire, rules: getRules(), options, connected: getConnected() });
}

// Every code that must be verified before publishing: the context and all forms drafted in this tab.
export const publishCodes = () => codesIn(get('context'),
  Object.keys(sessionStorage).filter(k => k.startsWith('vcei.form.')).map(k => get(k.slice(5))));

export async function publishDraft({ token, repo = MARKETPLACE }) {
  const codes = publishCodes();
  if (!codes.length || blockers(codes, get('codes')).length) throw new Error('Verify every code first.');
  const { manifest, files } = await draftPackage();
  return { ...await openPullRequest({ token, repo, manifest, files }), manifest };
}

// Analytics drafted from one EMR or PHR form, with the same LOINC and unit checks as publishing.
import { compile } from './questionnaire.js';
import { exportCase, fromContext } from './export-case.js';
import { exportCohort } from './export-cohort.js';

// formId is `form.<emr|phr>.<name>`, the key the form draft is kept under. Throws when the form has nothing usable.
export async function draftFromForm(scope, formId, spec, context) {
  const name = formId.split('.').slice(2).join('.');
  const options = fromContext(context, name), q = compile(spec);
  const made = scope === 'case' ? exportCase(q, options) : await exportCohort(q, options);
  const runsAs = scope === 'case' ? made.pathway.steps.map(s => s.analytic) : made.module.analytics;
  const missing = made.skipped.map(s => `${s.text} (${s.why})`).join('; ');
  return { id: options.key, scope, title: `${name}: ${scope} analytics`, intent: `Drafted from the ${formId.split('.')[1].toUpperCase()} form`,
    disease: context.title, status: missing ? 'partial' : 'ready', runsAs, ...(missing && { missing }), formId };
}

// Published form of a saved analytic (fhir/analytics/<scope>-<id>.json): it names app analytics to run, no more.
// Records drafted from a form are not listed here: they travel as that form's links.
export const runnable = items => (items ?? []).filter(i => !i.formId && i.status !== 'needs-app-change' && i.runsAs?.length);
export const publishable = items => runnable(items).filter(i => i.picked);

export function analyticRecord(item, form) {
  const { id, scope, title, intent, disease, runsAs, status, requires, missing } = item;
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id) || !['case', 'cohort'].includes(scope)) throw new Error(`${title} has no safe id or scope.`);
  if (scope === 'cohort' && !requires) throw new Error(`${title} names no disease module to run on.`);
  return { format: 'vcei-analytic/1', id, scope, title, intent, disease, status: 'draft', coverage: status, runsAs,
    ...(requires && { requires }), ...(missing && { missing }), ...(form && { form }) };
}
// What catalog.json says about one record. scripts/catalog-diseases.js in the Marketplace writes the same.
export const catalogEntry = (path, r) => ({ path, id: r.id, scope: r.scope, title: r.title, disease: r.disease, runsAs: r.runsAs,
  ...(r.requires && { requires: r.requires }), ...(r.form && { form: r.form }) });

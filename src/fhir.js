import { indexStructureDefinitionBundle, validateResource } from '@medplum/core';
import { readJson } from '@medplum/definitions';

let ready = false;
// Structural FHIR R4 validation. Does not check codes or SDC profiles.
export function validateFhir(resource) {
  if (!ready) {
    for (const f of ['profiles-types', 'profiles-resources']) indexStructureDefinitionBundle(readJson(`fhir/r4/${f}.json`));
    ready = true;
  }
  try { return validateResource(resource).filter(i => i.severity === 'error' || i.severity === 'fatal').map(i => i.details?.text ?? i.code); }
  catch (e) { return (e.outcome?.issue ?? [{ details: { text: e.message } }]).map(i => i.details?.text); }
}

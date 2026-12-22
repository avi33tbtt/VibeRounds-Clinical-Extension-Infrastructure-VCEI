// Counts what imported data holds. Pure functions: nothing is stored or sent.
export const KNOWN = ['http://loinc.org', 'http://snomed.info/sct', 'http://www.nlm.nih.gov/research/umls/rxnorm', 'http://hl7.org/fhir/sid/icd-10'];
const CONCEPT = { Observation: 'code', Condition: 'code', MedicationStatement: 'medicationCodeableConcept', MedicationRequest: 'medicationCodeableConcept' };

export const patientOf = r => r.resourceType === 'Patient' ? r.id : r.subject?.reference?.replace(/^(urn:uuid:|(.*\/)?Patient\/)/, '');
export const dateOf = r => (r.effectiveDateTime ?? r.effectivePeriod?.start ?? r.onsetDateTime ?? r.authoredOn ?? '').slice(0, 10);
export const unitOf = r => r.valueQuantity ? r.valueQuantity.unit ?? r.valueQuantity.code ?? '(no unit)' : null;

// One row per resource type and code. A standard coding wins over a local one.
export function profile(resources) {
  const rows = new Map(), patients = new Set();
  for (const r of resources) {
    const patient = patientOf(r);
    if (patient) patients.add(patient);
    const field = CONCEPT[r.resourceType];
    if (!field) continue;
    const codings = r[field]?.coding ?? [];
    const coding = codings.find(c => KNOWN.includes(c.system)) ?? codings[0];
    const system = coding?.system ?? '', code = coding?.code ?? '';
    const display = coding?.display ?? r[field]?.text ?? '';
    const key = [r.resourceType, system, code || display].join('|');
    let row = rows.get(key);
    if (!row) rows.set(key, row = { type: r.resourceType, system, code, display, mapped: !!code && KNOWN.includes(system), count: 0, patients: new Set(), units: {}, text: 0, latest: '' });
    row.count++;
    if (patient) row.patients.add(patient);
    const unit = unitOf(r);
    if (unit !== null) row.units[unit] = (row.units[unit] ?? 0) + 1;
    else if (r.valueString !== undefined) row.text++;
    if (dateOf(r) > row.latest) row.latest = dateOf(r);
  }
  return { patients: patients.size, records: resources.length,
    rows: [...rows.values()].map(r => ({ ...r, patients: r.patients.size })).sort((a, b) => b.count - a.count) };
}

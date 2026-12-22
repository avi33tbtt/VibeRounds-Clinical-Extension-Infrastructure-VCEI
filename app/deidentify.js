// De-identifies one patient's records by building new ones from an allow-list. All free text, names,
// ids, addresses, full dates and extensions are left behind. Rare combinations can still identify a
// person, so this is not a guarantee: the person checks the text before it is sent.
import { patientOf } from './profile.js';

const CODES = { 'http://loinc.org': /^\d{1,7}-\d$/, 'http://snomed.info/sct': /^\d{6,18}$/,
  'http://www.nlm.nih.gov/research/umls/rxnorm': /^\d{1,8}$/, 'http://hl7.org/fhir/sid/icd-10': /^[A-Z]\d{2}(\.[0-9A-Z]{1,4})?$/ };
const UNITS = new Set(['%', 'mg/dL', 'mmol/L', 'mmol/mol', 'g/dL', 'g/L', 'mg/L', 'umol/L', 'meq/L', 'mEq/L', 'U/L', 'IU/L', 'pg/mL', 'ng/mL', 'kg', 'g', 'cm', 'm',
  'kg/m2', 'mm[Hg]', 'mm Hg', 'mmHg', '/min', 'beats/min', 'Cel', 'degF', 'mL/min', 'mL/min/{1.73_m2}', 'mg/g', '10*3/uL', '10*6/uL', 'fL']);
const FIELD = { Condition: 'code', Observation: 'code', MedicationStatement: 'medicationCodeableConcept', MedicationRequest: 'medicationCodeableConcept' };
const STATUS = ['active', 'completed', 'stopped', 'final', 'amended'];

const codingsOf = c => (c?.coding ?? []).filter(x => Object.hasOwn(CODES, x.system) && CODES[x.system].test(x.code)).map(x => ({ system: x.system, code: x.code }));
const year = d => /^(19|20)\d{2}/.exec(d ?? '')?.[0];

export function ageBand(birthDate, today = new Date()) {
  const born = new Date(birthDate);
  if (!birthDate || Number.isNaN(born.getTime())) return 'unknown';
  const age = Math.floor((today - born) / 31557600000);
  if (age < 0) return 'unknown';
  if (age >= 90) return '90+';
  return `${Math.floor(age / 10) * 10}-${Math.floor(age / 10) * 10 + 9}`;
}

// -> { bundle, dropped: number of records with no usable code }
export function deidentify(resources, patient, today = new Date()) {
  const entry = [];
  let dropped = 0;
  const person = resources.find(r => r.resourceType === 'Patient' && r.id === patient);
  const gender = ['male', 'female', 'other'].includes(person?.gender) ? person.gender : 'unknown';
  entry.push({ resource: { resourceType: 'Patient', gender, extension: [{ url: 'age-band', valueString: ageBand(person?.birthDate, today) }] } });
  for (const r of resources) {
    const field = FIELD[r.resourceType];
    if (!field || patientOf(r) !== patient || r.status === 'entered-in-error') continue;
    const coding = codingsOf(r[field]);
    if (!coding.length) { dropped++; continue; }
    const out = { resourceType: r.resourceType, [field]: { coding } };
    if (STATUS.includes(r.status)) out.status = r.status;
    const clinical = r.clinicalStatus?.coding?.[0]?.code;
    if (['active', 'recurrence', 'relapse', 'inactive', 'remission', 'resolved'].includes(clinical)) out.clinicalStatus = { coding: [{ code: clinical }] };
    const when = year(r.effectiveDateTime ?? r.effectivePeriod?.start), onset = year(r.onsetDateTime);
    if (when) out.effectiveDateTime = when;
    if (onset) out.onsetDateTime = onset;
    const q = r.valueQuantity, unit = q?.code ?? q?.unit;
    if (typeof q?.value === 'number' && Math.abs(q.value) < 100000) out.valueQuantity = { value: q.value, ...(UNITS.has(unit) && { unit }) };
    entry.push({ resource: out });
  }
  return { bundle: { resourceType: 'Bundle', type: 'collection', entry }, dropped };
}

// Medicine context. Only medicines listed here are known; anything else is reported, never guessed.
import { compile, withIds } from './questionnaire.js';
import { patientOf } from './profile.js';

export const RXNORM = 'http://www.nlm.nih.gov/research/umls/rxnorm';
const lab = (text, code, unit) => ({ text, type: 'decimal', unit, system: 'http://loinc.org', code });
const METFORMIN_LABEL = { source: 'DailyMed metformin hydrochloride tablets label, setid 2387a618-24d8-4813-aa83-9114edb35374, read 2026-12-23',
  url: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2387a618-24d8-4813-aa83-9114edb35374' };
const egfr = (id, value, level, message) => ({ id, title: 'eGFR with metformin', code: { system: 'http://loinc.org', code: '33914-3' },
  unit: 'mL/min/{1.73_m2}', op: '<', value, level, message, evidence: { source: METFORMIN_LABEL.source, reviewedBy: null } });

export const MEDICINES = {
  '6809': { name: 'Metformin', ...METFORMIN_LABEL,
    monitoring: [lab('eGFR (check before starting and periodically)', '33914-3', 'mL/min/{1.73_m2}'),
      lab('Haemoglobin (yearly)', '718-7', 'g/dL'), lab('Vitamin B12 (every 2 to 3 years)', '2132-9', 'pg/mL')],
    contraindications: ['Known hypersensitivity to metformin', 'Acute or chronic metabolic acidosis, including diabetic ketoacidosis', 'eGFR below 30 mL/min/1.73 m2'],
    rules: [egfr('metformin-egfr-30', 30, 'critical', 'Label: metformin is contraindicated with eGFR below 30.'),
      egfr('metformin-egfr-45', 45, 'warning', 'Label: assess benefit and risk of continuing when eGFR falls below 45.')] }
};

export function medicineContext(codes) {
  const known = [...new Set(codes)].filter(c => Object.hasOwn(MEDICINES, c)), unknown = [...new Set(codes)].filter(c => !Object.hasOwn(MEDICINES, c));
  const forms = known.map(c => { const m = MEDICINES[c]; return compile(withIds({ title: `${m.name} monitoring`, groups: [
    { title: 'Measurements', items: m.monitoring },
    { title: `${m.name} contraindications`, items: m.contraindications.map(text => ({ text, type: 'boolean' })) }] })); });
  return { forms, rules: known.flatMap(c => MEDICINES[c].rules), sources: known.map(c => MEDICINES[c]), unknown };
}

// RxNorm codes of one patient's active medicines in imported data.
export const activeMedicines = (resources, patient) => resources
  .filter(r => ['MedicationStatement', 'MedicationRequest'].includes(r.resourceType) && r.status === 'active' && patientOf(r) === patient)
  .map(r => (r.medicationCodeableConcept?.coding ?? []).find(c => c.system === RXNORM)?.code ?? '(no RxNorm code)');

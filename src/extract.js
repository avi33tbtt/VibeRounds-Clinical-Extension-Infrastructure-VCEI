// SDC observation-based extraction: one Observation per answered item marked for extraction.
const EXTRACT = 'http://hl7.org/fhir/uv/sdc/StructureDefinition/sdc-questionnaire-observationExtract';
const UNIT = 'http://hl7.org/fhir/StructureDefinition/questionnaire-unit';
const ext = (item, url) => item.extension?.find(e => e.url === url);

export function extractObservations(questionnaire, response) {
  if (!['completed', 'amended'].includes(response.status)) return [];
  if (!response.subject || !response.authored) throw new Error('response needs subject and authored');
  const defs = new Map();
  (function index(items = []) { for (const i of items) { defs.set(i.linkId, i); index(i.item); } })(questionnaire.item);
  const out = [];
  (function walk(items = []) {
    for (const r of items) {
      const def = defs.get(r.linkId);
      if (def && ext(def, EXTRACT)?.valueBoolean && def.code) {
        const unit = ext(def, UNIT)?.valueCoding;
        for (const a of r.answer ?? []) {
          const number = a.valueDecimal ?? a.valueInteger;
          if (number === undefined) continue; // only numeric items so far
          out.push({
            resourceType: 'Observation', status: response.status === 'amended' ? 'amended' : 'final',
            code: { coding: def.code }, subject: response.subject, effectiveDateTime: response.authored,
            valueQuantity: { value: number, ...(unit && { unit: unit.display ?? unit.code, system: unit.system, code: unit.code }) },
            ...(response.id && { derivedFrom: [{ reference: `QuestionnaireResponse/${response.id}` }] })
          });
        }
      }
      walk(r.item);
      for (const a of r.answer ?? []) walk(a.item);
    }
  })(response.item);
  return out;
}

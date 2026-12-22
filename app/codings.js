// Which code system to use by default for each kind of item. The person can change these in Settings.
export const SYSTEMS = {
  'LOINC': 'http://loinc.org',
  'RxNorm': 'http://www.nlm.nih.gov/research/umls/rxnorm',
  'SNOMED CT': 'http://snomed.info/sct',
  'ICD-10': 'http://hl7.org/fhir/sid/icd-10'
};
export const KINDS = { lab: 'Lab test', medication: 'Medication', other: 'Other' };
export const DEFAULTS = { lab: SYSTEMS.LOINC, medication: SYSTEMS.RxNorm, other: SYSTEMS['SNOMED CT'] };
const NAME = 'vcei.codings';

// Holds only system addresses, so it is remembered on this device.
export function codings(store = globalThis.localStorage) {
  let saved = {};
  try { saved = JSON.parse(store.getItem(NAME)) ?? {}; } catch { /* no storage: use the defaults */ }
  return Object.fromEntries(Object.keys(DEFAULTS).map(k => [k, saved[k]?.trim() || DEFAULTS[k]]));
}
export const saveCodings = (value, store = globalThis.localStorage) => store.setItem(NAME, JSON.stringify(value));
export const resetCodings = (store = globalThis.localStorage) => store.removeItem(NAME);

export const codingPrompt = (c = codings()) =>
  `Default code systems: lab tests ${c.lab}; medications ${c.medication}; everything else ${c.other}. Give each item a kind: lab, medication or other.`;

// Sets an item's kind. A system that was only a default is swapped, and its code dropped: it belongs to the old system.
export function applyKind(item, kind, c = codings()) {
  const system = item.system?.trim();
  if (!system || (system === c[item.kind ?? 'other'] && system !== c[kind])) { item.system = c[kind]; if (system) item.code = ''; }
  item.kind = kind;
  return item;
}

// Fills the default system on drafted items that have none.
export function withDefaults(spec, c = codings()) {
  for (const g of spec.groups) for (const x of g.items) {
    x.kind = x.kind in KINDS ? x.kind : 'other';
    if (!x.system?.trim()) x.system = c[x.kind];
  }
  return spec;
}

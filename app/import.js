// Parses synthetic FHIR JSON, NDJSON and Synthea CSV in memory. File checks follow the Case app's import-core.js.
export const MAX_BYTES = 20 * 1024 * 1024; // all files of one import together
const SNOMED = 'http://snomed.info/sct', LOINC = 'http://loinc.org', RXNORM = 'http://www.nlm.nih.gov/research/umls/rxnorm';

const concept = (system, f) => ({ coding: [{ system, code: f.CODE, ...(f.DESCRIPTION && { display: f.DESCRIPTION }) }] });
const subject = f => ({ reference: `Patient/${f.PATIENT}` });
const TABLES = {
  patients: { need: ['ID'], make: f => ({ resourceType: 'Patient', id: f.ID, gender: { M: 'male', F: 'female' }[f.GENDER] ?? 'unknown', ...(f.BIRTHDATE && { birthDate: f.BIRTHDATE }) }) },
  conditions: { need: ['PATIENT', 'CODE'], make: f => ({ resourceType: 'Condition', subject: subject(f), code: concept(SNOMED, f), ...(f.START && { onsetDateTime: f.START }) }) },
  observations: { need: ['PATIENT', 'CODE'], make: f => {
    const r = { resourceType: 'Observation', status: 'final', subject: subject(f), code: concept(LOINC, f), ...(f.DATE && { effectiveDateTime: f.DATE }) };
    if (f.TYPE !== 'text' && f.VALUE && Number.isFinite(Number(f.VALUE))) r.valueQuantity = { value: Number(f.VALUE), ...(f.UNITS && { unit: f.UNITS }) };
    else if (f.VALUE) r.valueString = f.VALUE;
    return r;
  } },
  medications: { need: ['PATIENT', 'CODE'], make: f => ({ resourceType: 'MedicationStatement', status: f.STOP ? 'completed' : 'active', subject: subject(f), medicationCodeableConcept: concept(RXNORM, f) }) }
};

export function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  const endRow = () => { row.push(field); if (row.length > 1 || row[0] !== '') rows.push(row); row = []; field = ''; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') { field += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && !field) quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') endRow();
    else if (c !== '\r') field += c;
  }
  if (quoted) throw new Error('The CSV file ends inside a quoted value.');
  if (field || row.length) endRow();
  return rows;
}

const isResource = r => !!r && typeof r === 'object' && typeof r.resourceType === 'string';

// One file -> { resources, bad: [first problems], skipped: number of bad rows or lines }. Throws if nothing can be used.
export function parseFile(name, text) {
  const base = name.toLowerCase(), kind = base.match(/\.(json|ndjson|jsonl|csv)$/)?.[1];
  if (!kind) throw new Error('Unsupported file type. Use .json, .ndjson, .jsonl or .csv.');
  const body = text.replace(/^\uFEFF/, '');
  if (!body.trim()) throw new Error('The file is empty.');
  const out = { resources: [], bad: [], skipped: 0 };
  const skip = why => { out.skipped++; if (out.bad.length < 5) out.bad.push(why); };
  if (kind === 'json') {
    let json;
    try { json = JSON.parse(body); } catch { throw new Error('Not valid JSON.'); }
    const list = Array.isArray(json) ? json : json?.resourceType === 'Bundle' ? (json.entry ?? []) : [json];
    list.forEach((e, i) => { const r = e?.resource ?? e; isResource(r) ? out.resources.push(r) : skip(`Entry ${i + 1} is not a FHIR resource.`); });
  } else if (kind === 'csv') {
    const table = TABLES[base.slice(0, -4).split(/[\\/ _.-]+/).pop()];
    if (!table) throw new Error(`Not a supported Synthea table. Name it ${Object.keys(TABLES).join(', ')}.`);
    const [first = [], ...rows] = parseCsv(body);
    const header = first.map(s => s.trim().toUpperCase());
    const missing = table.need.filter(k => !header.includes(k));
    if (missing.length) throw new Error(`Missing column(s): ${missing.join(', ')}.`);
    rows.forEach((cells, i) => {
      const f = Object.fromEntries(header.map((k, j) => [k, (cells[j] ?? '').trim()]));
      if (cells.length !== header.length || table.need.some(k => !f[k])) skip(`Row ${i + 1} is incomplete.`);
      else out.resources.push(table.make(f));
    });
  } else {
    body.split('\n').forEach((line, i) => {
      if (!line.trim()) return;
      let r;
      try { r = JSON.parse(line); } catch { return skip(`Line ${i + 1} is not valid JSON.`); }
      isResource(r) ? out.resources.push(r) : skip(`Line ${i + 1} is not a FHIR resource.`);
    });
  }
  if (!out.resources.length) throw new Error(out.bad[0] ?? 'No resources found in the file.');
  return out;
}

// files: [{ name, size, text() }]. Nothing is read if the total is over the limit.
export async function importFiles(files, limit = MAX_BYTES) {
  const total = files.reduce((t, f) => t + f.size, 0);
  if (total > limit) throw new Error(`The files total ${(total / 1048576).toFixed(1)} MB; the limit is ${limit / 1048576} MB.`);
  const resources = [], report = [];
  for (const f of files) {
    try {
      const r = parseFile(f.name, await f.text());
      for (const x of r.resources) resources.push(x);
      report.push({ name: f.name, ok: true, count: r.resources.length, skipped: r.skipped, problems: r.bad });
    } catch (e) { report.push({ name: f.name, ok: false, count: 0, skipped: 0, problems: [e.message] }); }
  }
  return { resources, report };
}

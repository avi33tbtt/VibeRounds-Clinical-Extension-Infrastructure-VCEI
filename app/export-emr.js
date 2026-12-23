// Turns the Studio draft into a `vcei-form/1` file for the Contextual EMR.
// Whatever the format cannot hold is listed in `dropped`, never left out silently.
const TYPES = ['decimal', 'integer', 'boolean', 'string', 'text', 'date', 'choice'];
const NUMERIC = ['decimal', 'integer'];
const OPS = ['<', '<=', '>', '>=', '=', '!='];
const RXNORM = 'http://www.nlm.nih.gov/research/umls/rxnorm';
const FORM_KEYS = ['resourceType', 'id', 'version', 'title', 'status', 'item'];
const ITEM_KEYS = ['linkId', 'text', 'type', 'code', 'extension', 'item', 'answerOption', 'enableWhen', 'enableBehavior', 'readOnly'];
// the one calculation the format knows
const BMI = /^\(%resource\.repeat\(item\)\.where\(linkId='([^']+)'\)\.answer\.value \/ \(%resource\.repeat\(item\)\.where\(linkId='([^']+)'\)\.answer\.value \/ 100\)\.power\(2\)\)\.round\(1\)$/;

const ext = (item, end) => item.extension?.find(e => e.url.endsWith(end));
const slug = (text, fallback) => String(text ?? '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^[^A-Za-z]+/, '') || fallback;

function unique(id, used) {
  let out = id;
  for (let n = 2; used.has(out); n++) out = `${id}-${n}`;
  used.add(out);
  return out;
}

export function toEmrForm({ questionnaire: q, id, version = q?.version ?? '0.1.0', contexts = [], audience = 'emr', rules = [] }) {
  if (!q?.item?.length) throw new Error('Draft a form first.');
  const dropped = [], ids = new Map(), used = new Set(), sectionIds = new Set(), pending = [], sections = [];
  const formId = slug(id ?? q.id, 'form');
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`The version ${version} must look like 1.0.0.`);
  for (const key of Object.keys(q)) if (!FORM_KEYS.includes(key)) dropped.push(`Form: "${key}" is not part of the EMR format.`);
  if (q.status && q.status !== 'draft') dropped.push(`Form: status "${q.status}" is exported as draft.`);

  const codings = [];
  for (const c of contexts) {
    if (c.system?.trim() && c.code?.trim()) {
      codings.push({ system: c.system.trim(), code: c.code.trim() });
      if (c.display) dropped.push(`Context ${c.code}: the name "${c.display}" is not kept, only the system and code.`);
    } else dropped.push(`Context "${c.display || c.code || c.system}" has no system and code, so it is left out.`);
  }

  function convert(item, label) {
    const at = `"${label}"`;
    if (!TYPES.includes(item.type)) return void dropped.push(`${at}: left out, the type "${item.type}" is not supported.`);
    const calculated = ext(item, '/sdc-questionnaire-calculatedExpression')?.valueExpression?.expression;
    const inputs = calculated && BMI.exec(calculated);
    if (calculated && !inputs) return void dropped.push(`${at}: left out, only the BMI calculation can be carried over.`);

    for (const key of Object.keys(item)) if (!ITEM_KEYS.includes(key)) dropped.push(`${at}: "${key}" is not carried over.`);
    if (item.readOnly && !inputs) dropped.push(`${at}: "readOnly" is not carried over.`);
    for (const e of item.extension ?? []) {
      if (!['/questionnaire-unit', '/chart', '/sdc-questionnaire-observationExtract', '/sdc-questionnaire-calculatedExpression'].some(end => e.url.endsWith(end)))
        dropped.push(`${at}: the extension ${e.url.split('/').pop()} is not carried over.`);
    }

    const code = item.code?.[0];
    if ((item.code?.length ?? 0) > 1) dropped.push(`${at}: only the first of ${item.code.length} codes is kept.`);
    if (code?.display) dropped.push(`${at}: the code name "${code.display}" is not kept.`);
    const medicine = code?.system === RXNORM && !NUMERIC.includes(item.type) && item.type !== 'date';
    const field = { id: unique(slug(item.linkId, 'field'), used), label: item.text || item.linkId, record: medicine ? 'MedicationStatement' : 'Observation', type: item.type,
      // a patient form is also shown to clinicians, who assign it
      audience: audience === 'phr' ? ['emr', 'phr'] : ['emr'] };
    ids.set(item.linkId, field.id);
    if (code?.system && code?.code) field.code = { system: code.system, code: code.code };
    else if (code) dropped.push(`${at}: the code has no system or no value, so it is left out.`);

    if (item.type === 'choice') {
      const options = [];
      for (const o of item.answerOption ?? []) {
        for (const key of Object.keys(o)) if (!['valueString', 'valueCoding'].includes(key)) dropped.push(`${at}: the option setting "${key}" is not carried over.`);
        const c = o.valueCoding;
        const value = o.valueString ?? c?.code;
        if (!value) dropped.push(`${at}: an option that is not text or a code is left out.`);
        else options.push({ value, label: c?.display ?? value, ...(c?.system && c.code && { code: { system: c.system, code: c.code } }) });
      }
      if (options.length) field.options = options;
      else { field.type = 'string'; dropped.push(`${at}: no usable options, exported as a text question.`); }
    } else if (item.answerOption) dropped.push(`${at}: options on a ${item.type} question are not carried over.`);

    const unit = ext(item, '/questionnaire-unit')?.valueCoding?.code;
    if (unit && NUMERIC.includes(item.type)) field.unit = unit;
    else if (unit) dropped.push(`${at}: a unit on a ${item.type} question is not carried over.`);
    if (ext(item, '/chart')?.valueCode === 'trend') field.chart = 'trend';
    pending.push({ field, item, inputs, at });
    return field;
  }

  // nested groups are flattened into their top-level section
  function walk(items, fields, depth) {
    for (const item of items ?? []) {
      if (item.type === 'group') {
        if (depth) dropped.push(`Group "${item.text}": nested groups are merged into the section above.`);
        for (const key of Object.keys(item)) if (!['linkId', 'text', 'type', 'item'].includes(key)) dropped.push(`Group "${item.text}": "${key}" is not carried over.`);
        walk(item.item, fields, depth + 1);
      } else {
        const field = convert(item, item.text || item.linkId);
        if (field) fields.push(field);
        if (item.item?.length) dropped.push(`"${item.text}": the questions nested under it are left out.`);
      }
    }
  }

  const loose = [];
  for (const item of q.item) {
    if (item.type !== 'group') { walk([item], loose, 0); continue; }
    const fields = [];
    walk([item], fields, 0);
    if (fields.length) sections.push({ id: unique(slug(item.linkId, 'section'), sectionIds), title: item.text || 'Group', fields });
    else dropped.push(`Group "${item.text}": left out, it has no question that can be carried over.`);
  }
  if (loose.length && sections.length) dropped.push('Questions outside a group are moved to a "General" section at the end.');
  if (loose.length) sections.push({ id: unique('general', sectionIds), title: 'General', fields: loose });
  if (!sections.length) throw new Error('No question can be carried over to the EMR.');

  // references between questions are set once every question has its id
  const byId = new Map(pending.map(p => [p.field.id, p.field]));
  for (const { field, item, inputs, at } of pending) {
    if (inputs) {
      const [weight, height] = [ids.get(inputs[1]), ids.get(inputs[2])];
      if (NUMERIC.includes(field.type) && NUMERIC.includes(byId.get(weight)?.type) && NUMERIC.includes(byId.get(height)?.type))
        field.calculate = { fn: 'bmi', inputs: { weight, height } };
      else dropped.push(`${at}: its BMI inputs are missing, so it is an ordinary entry.`);
    }
    const when = item.enableWhen ?? [];
    if (!when.length) continue;
    const w = when[0];
    const answer = w.answerBoolean ?? w.answerDecimal ?? w.answerInteger ?? w.answerString ?? w.answerDate ?? w.answerCoding?.code;
    const ref = ids.get(w.question);
    if (when.length > 1 || !OPS.includes(w.operator) || answer === undefined || !ref || ref === field.id)
      dropped.push(`${at}: its show-when condition cannot be carried over, so it is always shown.`);
    else field.showWhen = { field: ref, op: w.operator, value: answer };
  }

  for (const rule of rules) {
    const at = `Rule "${rule.title}"`;
    const matches = [...byId.values()].filter(f => f.code?.system === rule.code?.system && f.code?.code === rule.code?.code);
    const targets = matches.filter(f => NUMERIC.includes(f.type) && f.unit === rule.unit);
    if (!targets.length) { dropped.push(`${at}: left out, ${matches.length ? `no question with its code uses the unit ${rule.unit}` : 'no question has its code'}.`); continue; }
    if (!OPS.includes(rule.op) || !Number.isFinite(rule.value)) { dropped.push(`${at}: left out, it needs an operator and a number.`); continue; }
    const source = rule.evidence?.source?.trim() || null;
    const reviewedBy = (source && rule.evidence?.reviewedBy?.trim()) || null;
    if (!reviewedBy && rule.evidence?.reviewedBy?.trim()) dropped.push(`${at}: a reviewer without a source does not count as reviewed.`);
    const message = [rule.title, rule.message].filter(Boolean).join('. ') || 'Alert';
    for (const field of targets) (field.rules ??= []).push({ op: rule.op, value: rule.value, level: rule.level, message, source, reviewedBy });
  }

  const form = { format: 'vcei-form/1', id: formId, version, status: 'draft', title: q.title || formId, contexts: codings, sections };
  return { form, dropped };
}

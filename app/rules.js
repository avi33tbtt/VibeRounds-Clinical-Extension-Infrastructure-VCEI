// Alert rules on numeric Observations, compiled to PlanDefinition with FHIRPath conditions.
import { patch } from './patch.js';
export const LEVELS = ['info', 'warning', 'critical'];
export const OPERATORS = ['<', '<=', '>', '>='];
const PRIORITY = { info: 'routine', warning: 'urgent', critical: 'stat' };
const UCUM = 'http://unitsofmeasure.org';

// A rule is { id, title, code: { system, code }, unit, op, value, level, message }.
export function expressionFor(rule) {
  if (!OPERATORS.includes(rule.op) || typeof rule.value !== 'number' || !Number.isFinite(rule.value)) throw new Error(`Rule ${rule.id} needs an operator and a number.`);
  return `%resource.value.ofType(Quantity).value ${rule.op} ${rule.value}`;
}

function built(rule) {
  if (!LEVELS.includes(rule.level)) throw new Error(`Rule ${rule.id} needs a level.`);
  return { id: rule.id, title: rule.title, description: rule.message, textEquivalent: evidenceLabel(rule), priority: PRIORITY[rule.level],
    ...(rule.evidence?.source?.trim() && { documentation: [{ type: 'citation', display: rule.evidence.source.trim() }] }),
    code: [{ coding: [{ system: rule.code.system, code: rule.code.code }] }],
    condition: [{ kind: 'applicability', expression: { language: 'text/fhirpath', expression: expressionFor(rule) } }],
    input: [{ type: 'Observation', codeFilter: [{ path: 'code', code: [rule.code] }],
      extension: [{ url: 'http://hl7.org/fhir/StructureDefinition/elementdefinition-allowedUnits', valueCodeableConcept: { coding: [{ system: UCUM, code: rule.unit }] } }] }] };
}

// A published action keeps what Studio does not edit.
function action(rule) {
  if (!rule.src) return built(rule);
  return patch(rule.src, built(parseRule(rule.src)), built(rule));
}

// A published action as an editable rule, or null when Studio cannot edit it.
export function parseRule(a) {
  const expression = a.condition?.length === 1 ? a.condition[0].expression?.expression : '';
  const found = /^%resource\.value\.ofType\(Quantity\)\.value (<=|>=|<|>) (-?\d+(?:\.\d+)?)$/.exec(expression ?? '');
  const code = a.code?.[0]?.coding?.[0], unit = a.input?.[0]?.extension?.[0]?.valueCodeableConcept?.coding?.[0]?.code, level = levelOf(a.priority);
  if (!found || !code || !unit || !level || !a.id) return null;
  const source = a.documentation?.[0]?.display ?? null, reviewedBy = /\. Reviewed by (.+)$/.exec(a.textEquivalent ?? '')?.[1] ?? null;
  return { id: a.id, title: a.title ?? a.id, code: { system: code.system, code: code.code }, unit, op: found[1], value: Number(found[2]), level,
    message: a.description ?? '', ...((source || reviewedBy) && { evidence: { source, reviewedBy } }), src: a };
}

// Reviewed only with both a source and a named reviewer. Anything less is an LLM draft.
export const DRAFT_LABEL = 'LLM draft, not reviewed';
export function evidenceLabel(rule) {
  const { source, reviewedBy } = rule.evidence ?? {};
  return source?.trim() && reviewedBy?.trim() ? `Source: ${source.trim()}. Reviewed by ${reviewedBy.trim()}` : DRAFT_LABEL;
}

export function toPlanDefinition(rules, { id, title }) {
  return { resourceType: 'PlanDefinition', id, status: 'draft', experimental: true, title,
    description: 'Prototype alert rules. Synthetic data only. Not for clinical use.', ...(rules.length && { action: rules.map(action) }) };
}

const levelOf = priority => Object.keys(PRIORITY).find(k => PRIORITY[k] === priority);
const sameCode = (a, b) => a.system === b.system && a.code === b.code;

// evaluate(resource, expression) is a FHIRPath engine. A unit that differs is reported, never converted.
export function runRules(plan, observation, evaluate) {
  return (plan.action ?? []).flatMap(a => {
    const code = a.code[0].coding[0];
    if (!(observation.code?.coding ?? []).some(c => sameCode(c, code))) return [];
    const want = a.input[0].extension[0].valueCodeableConcept.coding[0].code;
    const q = observation.valueQuantity, has = q?.code ?? q?.unit;
    const base = { id: a.id, level: levelOf(a.priority), message: a.description, evidence: a.textEquivalent ?? DRAFT_LABEL };
    if (typeof q?.value !== 'number') return [{ ...base, status: 'not-a-number' }];
    if (has !== want) return [{ ...base, status: 'unit-differs' }];
    const result = evaluate(observation, a.condition[0].expression.expression);
    return [{ ...base, status: result[0] === true ? 'fired' : 'clear' }];
  });
}

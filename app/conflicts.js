// Targets for the same code, direction and level that differ between conditions. Never picked silently.
const slot = r => [r.code.system, r.code.code, r.op[0], r.level].join('|');
const target = r => `${r.op} ${r.value} ${r.unit}`;

// sets: [{ name, rules }] -> { rules: undisputed, conflicts: [{ key, options: [{ from, rule }] }] }
export function mergeRules(sets) {
  const slots = new Map();
  for (const { name, rules } of sets) for (const rule of rules) {
    const k = slot(rule), list = slots.get(k) ?? slots.set(k, []).get(k);
    if (!list.some(o => target(o.rule) === target(rule))) list.push({ from: name, rule });
  }
  const rules = [], conflicts = [];
  for (const [key, options] of slots) options.length === 1 ? rules.push(options[0].rule) : conflicts.push({ key, options });
  return { rules, conflicts };
}

// choices: { [key]: option index }. Throws until every conflict has a choice.
export function resolve({ rules, conflicts }, choices) {
  const picked = conflicts.map(c => {
    const option = c.options[choices[c.key]];
    if (!option) throw new Error('Choose a target for every conflict.');
    return option.rule;
  });
  const ids = new Set();
  return [...rules, ...picked].map(r => { let id = r.id, n = 2; while (ids.has(id)) id = `${r.id}-${n++}`; ids.add(id); return { ...r, id }; });
}

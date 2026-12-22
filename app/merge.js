// Merges forms for several conditions: one item per code. Items without a code are all kept.
const codesOf = i => (i.code ?? []).map(c => `${c.system}|${c.code}`);
const unitOf = i => i.extension?.find(e => e.url.endsWith('/questionnaire-unit'))?.valueCoding?.code ?? '';

// forms: Questionnaires -> { questionnaire, merged: [{ text, from, into, unitDiffers }] }
export function mergeForms(forms, title = forms.map(f => f.title).join(' + ')) {
  const byCode = new Map(), ids = new Set(), groups = [], merged = [];
  const free = id => { let out = id, n = 2; while (ids.has(out)) out = `${id}-${n++}`; ids.add(out); return out; };
  for (const form of forms) {
    const renamed = new Map(), added = [];
    const take = item => {
      const kept = codesOf(item).map(k => byCode.get(k)).find(Boolean);
      if (kept) {
        renamed.set(item.linkId, kept.linkId);
        merged.push({ text: item.text, from: form.title, into: kept.text, unitDiffers: unitOf(item) !== unitOf(kept) });
        return null;
      }
      const copy = structuredClone(item);
      copy.linkId = free(item.linkId);
      if (copy.linkId !== item.linkId) renamed.set(item.linkId, copy.linkId);
      for (const k of codesOf(copy)) byCode.set(k, copy);
      added.push(copy);
      if (copy.item) copy.item = copy.item.map(take).filter(Boolean);
      return copy;
    };
    for (const item of form.item ?? []) {
      const same = item.type === 'group' && groups.find(g => g.type === 'group' && g.text === item.text);
      if (same) { renamed.set(item.linkId, same.linkId); same.item.push(...item.item.map(take).filter(Boolean)); }
      else { const copy = take(item); if (copy) groups.push(copy); }
    }
    // Skip logic and calculations follow the item to its new linkId.
    const swap = id => renamed.get(id) ?? id;
    for (const item of added) {
      for (const w of item.enableWhen ?? []) w.question = swap(w.question);
      for (const e of item.extension ?? []) if (e.valueExpression?.expression)
        e.valueExpression.expression = e.valueExpression.expression.replace(/linkId\s*=\s*'([^']+)'/g, (all, id) => all.replace(`'${id}'`, `'${swap(id)}'`));
    }
  }
  return { questionnaire: { resourceType: 'Questionnaire', status: 'draft', experimental: true, title, subjectType: ['Patient'],
    description: 'Merged draft. Synthetic data only. Not clinically reviewed.', item: groups.filter(g => g.type !== 'group' || g.item.length) }, merged };
}

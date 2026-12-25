// Applies to a published object only what differs between two things the builder made from it.
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function patch(source, before, after) {
  const out = { ...source };
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (same(before[key], after[key])) continue;
    if (after[key] === undefined) delete out[key]; else out[key] = after[key];
  }
  return out;
}

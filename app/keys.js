// Keys for published content. 31 characters at most (the Cohort app's limit); a longer name is cut and given a
// short hash of the whole name, so two long names do not end up with the same key.
const slug = t => String(t ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function hash(t) {
  let h = 2166136261;
  for (const c of t) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
  return h.toString(16).padStart(8, '0').slice(0, 6);
}
export function keyFor(context, name) {
  const full = ['vcei', slug(context), slug(name)].filter(Boolean).join('-');
  return full.length <= 31 ? full : `${full.slice(0, 24).replace(/-$/, '')}-${hash(full)}`;
}

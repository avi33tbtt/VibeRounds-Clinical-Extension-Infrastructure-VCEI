// Small JSON Schema subset: type, required, properties, items, enum, minItems.
export function check(schema, value, path = 'answer') {
  const type = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;
  if (schema.type && schema.type !== type) return [`${path} must be ${schema.type}`];
  const errors = [];
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${path} must be one of ${schema.enum.join(', ')}`);
  if (type === 'array') {
    if (value.length < (schema.minItems ?? 0)) errors.push(`${path} needs at least ${schema.minItems}`);
    if (schema.items) value.forEach((v, i) => errors.push(...check(schema.items, v, `${path}[${i}]`)));
  }
  if (type === 'object') {
    for (const k of schema.required ?? []) if (!(k in value)) errors.push(`${path}.${k} is missing`);
    for (const [k, s] of Object.entries(schema.properties ?? {})) if (k in value) errors.push(...check(s, value[k], `${path}.${k}`));
  }
  return errors;
}

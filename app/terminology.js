// Checks codes against terminology servers (see DECISIONS.md). Only the system and code are sent.
export const RXNORM = 'http://www.nlm.nih.gov/research/umls/rxnorm';
const TX = 'https://tx.fhir.org/r4/CodeSystem/$validate-code';
const ON_TX = ['http://loinc.org', 'http://snomed.info/sct'];
export const keyOf = c => `${c.system.trim()}|${c.code.trim()}`;

// 'verified', 'false' (the server says it does not exist) or 'unverified' (could not check).
export async function verify({ system, code }, fetcher = fetch) {
  system = (system ?? '').trim(); code = (code ?? '').trim();
  const no = { status: 'unverified' };
  if (!system || !code) return no;
  try {
    if (system === RXNORM) {
      if (!/^\d+$/.test(code)) return { status: 'false' };
      const res = await fetcher(`https://rxnav.nlm.nih.gov/REST/rxcui/${code}/properties.json`);
      if (!res.ok) return no;
      const name = (await res.json())?.properties?.name;
      return name ? { status: 'verified', display: name } : { status: 'false' };
    }
    if (!ON_TX.includes(system)) return no;
    const res = await fetcher(`${TX}?${new URLSearchParams({ url: system, code })}`, { headers: { Accept: 'application/fhir+json' } });
    if (!res.ok) return no;
    const params = (await res.json()).parameter ?? [];
    const result = params.find(p => p.name === 'result')?.valueBoolean;
    if (result === true) return { status: 'verified', display: params.find(p => p.name === 'display')?.valueString };
    return { status: result === false ? 'false' : 'unverified' };
  } catch { return no; }
}

// Every code in the given context card and form specs.
export function codesIn(context, specs) {
  const all = (context?.codes ?? []).map(c => ({ system: c.system, code: c.code, where: `Context: ${c.display || c.code}` }));
  for (const spec of specs) for (const g of spec.groups) for (const x of g.items)
    if (x.system?.trim() || x.code?.trim()) all.push({ system: x.system ?? '', code: x.code ?? '', where: `${spec.title}: ${x.text}` });
  return all;
}

// Anything not verified blocks publishing.
export const blockers = (codes, results) => codes.map(c => ({ ...c, status: results?.[keyOf(c)]?.status ?? 'unverified' })).filter(c => c.status !== 'verified');

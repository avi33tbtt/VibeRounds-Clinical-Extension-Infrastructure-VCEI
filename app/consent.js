// Sends de-identified records to the model only with consent, and only the exact text that was shown.
import { askJson } from './llm.js';

const forms = { type: 'array', items: { type: 'object', required: ['name', 'reason'], properties: { name: { type: 'string' }, reason: { type: 'string' } } } };
export const RANKED = { type: 'object', required: ['problems'], properties: { problems: { type: 'array', minItems: 1, items: {
  type: 'object', required: ['name', 'reason', 'forms'], properties: { name: { type: 'string' }, reason: { type: 'string' }, forms } } } } };

export const promptFor = bundle => `De-identified patient records: ${JSON.stringify(bundle)}\nRank the health problems, most important first, at most 5. For each give a short reason and up to 3 forms worth building.`;

export async function sendWithConsent(settings, text, consented, fetcher) {
  if (consented !== true) throw new Error('Tick the consent box first. Nothing was sent.');
  return askJson(settings, text, RANKED, fetcher);
}

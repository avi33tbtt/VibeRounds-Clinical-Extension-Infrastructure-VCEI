import { check } from './schema.js';

export async function chat({ key, model }, messages, fetcher = fetch) {
  const res = await fetcher('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, max_tokens: 4000, messages })
  });
  if (!res.ok) throw new Error(`OpenRouter answered ${res.status}. Check the key, model name and credit.`);
  const text = (await res.json()).choices?.[0]?.message?.content;
  if (!text) throw new Error('The model returned no answer. Try again or pick another model.');
  return text;
}

// Returns JSON that passes the schema. A bad answer gets one retry, then an error.
export async function askJson(settings, prompt, schema, fetcher) {
  if (!settings.key || !settings.model) throw new Error('Add your OpenRouter key and model in Settings first.');
  const messages = [
    { role: 'system', content: `You draft clinical content for review. Never include patient data. Reply with only JSON matching this schema: ${JSON.stringify(schema)}` },
    { role: 'user', content: prompt }
  ];
  let errors;
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await chat(settings, messages, fetcher);
    try {
      const data = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
      errors = check(schema, data);
      if (!errors.length) return data;
    } catch { errors = ['not valid JSON']; }
    messages.push({ role: 'assistant', content: text }, { role: 'user', content: `Rejected: ${errors.slice(0, 5).join('; ')}. Send corrected JSON only.` });
  }
  throw new Error(`The model's answer was rejected twice: ${errors[0]}.`);
}

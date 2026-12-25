// OpenRouter settings. Kept in sessionStorage unless the person chooses to remember them.
const NAME = 'vcei.llm';
export function load() {
  try { return JSON.parse(sessionStorage.getItem(NAME) ?? localStorage.getItem(NAME)) ?? {}; } catch { return {}; }
}
export function save({ key, model }, remember) {
  clear();
  (remember ? localStorage : sessionStorage).setItem(NAME, JSON.stringify({ key, model }));
}
export function clear() { sessionStorage.removeItem(NAME); localStorage.removeItem(NAME); }

export async function testCall({ key, model }) {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, max_tokens: 16, messages: [{ role: 'user', content: 'Reply with OK.' }] })
  });
  if (!res.ok) throw new Error(`OpenRouter answered ${res.status}. Check the key, model name and credit.`);
  if (!(await res.json()).choices?.length) throw new Error('OpenRouter returned no answer. Try another model.');
}

document.addEventListener('screen', ({ detail: { id, main } }) => {
  if (id !== 'settings') return;
  main.insertAdjacentHTML('beforeend', `
    <label for="key">OpenRouter API key</label><input id="key" type="password" autocomplete="off">
    <label for="model">Model name, as listed on OpenRouter</label><input id="model" autocomplete="off" spellcheck="false">
    <label><input id="remember" type="checkbox"> Remember on this device (not for shared computers)</label>
    <button id="save" class="primary">Save settings</button><button id="test">Test connection</button><button id="clear">Clear</button>
    <p id="status" role="status"></p>`);
  const el = n => main.querySelector(`#${n}`), say = t => { el('status').textContent = t; };
  const values = () => ({ key: el('key').value.trim(), model: el('model').value.trim() });
  const now = load();
  el('key').value = now.key ?? ''; el('model').value = now.model ?? '';
  el('remember').checked = !!localStorage.getItem(NAME);
  const complete = () => { const v = values(); if (v.key && v.model) return v; say('Enter a key and a model name.'); };
  el('save').onclick = () => { const v = complete(); if (!v) return; try { save(v, el('remember').checked); say('Settings saved.'); } catch { say('This browser blocked storage.'); } };
  el('clear').onclick = () => { clear(); el('key').value = el('model').value = ''; el('remember').checked = false; say('Settings cleared.'); };
  el('test').onclick = async () => {
    const v = complete(); if (!v) return;
    say('Testing...');
    try { await testCall(v); say('Connection works.'); } catch (e) { say(e.message); }
  };
});

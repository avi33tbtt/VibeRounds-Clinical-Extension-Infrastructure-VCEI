// Working draft for this tab only. Holds no patient data and no key.
export const get = k => { try { return JSON.parse(sessionStorage.getItem(`vcei.${k}`)); } catch { return null; } };
export const set = (k, v) => sessionStorage.setItem(`vcei.${k}`, JSON.stringify(v));
export const drop = prefix => Object.keys(sessionStorage).filter(k => k.startsWith(`vcei.${prefix}`)).forEach(k => sessionStorage.removeItem(k));
export function h(tag, props = {}, ...children) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children);
  return el;
}
// Runs a slow action from a button, showing progress and errors in the status line.
export async function busy(button, status, action) {
  button.disabled = true; status.textContent = 'Working...';
  try { await action(); status.textContent = ''; } catch (e) { status.textContent = e.message; }
  button.disabled = false;
}
export const onScreen = (name, render) => document.addEventListener('screen', ({ detail: { id, main } }) => {
  if (id !== name) return;
  main.querySelector('p')?.remove();
  render(main);
});

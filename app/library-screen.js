// Library > My analytics: the saved records, grouped by disease. Kept for this tab only.
import { change, remove, byDisease, statusText } from './items.js';
import { get, set, h, onScreen } from './store.js';

onScreen('library', main => {
  const out = h('div');
  const draw = () => {
    const items = get('items') ?? [];
    out.replaceChildren(...(items.length ? byDisease(items).flatMap(([disease, list]) => [h('h4', { textContent: disease }), h('ul', {}, ...list.map(item => {
      const title = h('input', { value: item.title, ariaLabel: `Title of ${item.title}` });
      title.onchange = () => { set('items', change(get('items'), item, { title: title.value.trim() || item.title })); draw(); };
      const pick = h('input', { type: 'checkbox', checked: !!item.picked });
      pick.onchange = () => { set('items', change(get('items'), item, { picked: pick.checked })); draw(); };
      const drop = h('button', { textContent: 'Remove' });
      drop.onclick = () => { set('items', remove(get('items'), item)); draw(); };
      return h('li', {}, title, h('br'), h('small', { textContent: `${item.scope}; ${item.formId ? `from form ${item.formId.split('.').slice(2).join('.')}` : 'no form'}; ${statusText(item)}` }),
        h('br'), h('label', {}, pick, ' Pick for publishing'), ' ', drop);
    }))]) : [h('p', { textContent: 'Nothing saved yet. Create analytics on the Map screen.' })]));
  };
  main.append(h('h3', { textContent: 'My analytics' }), out);
  draw();
});

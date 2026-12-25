// The saved analytics that can be published, with a tick for each. The ticks are the Library's "Pick for publishing".
import { runnable } from './publish-analytics.js';
import { change } from './items.js';
import { get, set, h } from './store.js';

export function analyticsPicker(prefix, changed = () => {}) {
  const items = runnable(get('items'));
  return h('fieldset', {}, h('legend', { textContent: 'Saved analytics to publish too' }),
    ...(items.length ? items.map(item => {
      const input = h('input', { type: 'checkbox', id: `${prefix}-pick-${item.scope}-${item.id}`, checked: !!item.picked });
      input.onchange = () => { set('items', change(get('items'), item, { picked: input.checked })); changed(); };
      return h('div', {}, h('label', {}, input, ` ${item.title} (${item.scope}, ${item.disease})`));
    }) : [h('p', { textContent: 'None saved. Create them on the Map screen.' })]),
    ...(items.length && get('questionnaire') ? [h('p', { textContent: 'Ticked ones are listed as connected to this form.' })] : []));
}

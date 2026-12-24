// Shows what the Case and Cohort apps can run today. Anything else is not available yet.
import { REGISTRY } from './analytics-registry.js';
import { h, onScreen } from './store.js';

onScreen('analytics', main => {
  const list = items => h('ul', {}, ...items.map(t => h('li', { textContent: t })));
  main.append(h('details', {}, h('summary', { textContent: 'What the apps can run' }), h('p', { textContent: 'Only these can be published. Other suggestions on the map are not available yet: they need an app change.' }),
    h('h3', { textContent: 'Case app analytics' }), list(REGISTRY.case.analytics.map(a => `${a.title ?? a.id} (${a.id}; ${a.modes.join(', ')})`)),
    h('p', { textContent: `A new disease can also use ${REGISTRY.case.newAnalytic}, built from its profile.` }),
    h('h3', { textContent: 'Cohort app disease modules' }), list(REGISTRY.cohort.analytics)));
});

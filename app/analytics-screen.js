// Shows what the Case and Cohort apps can run today. Anything else is not available yet.
import { REGISTRY } from './analytics-registry.js';
import { exportCase, fromContext } from './export-case.js';
import { get, h, onScreen } from './store.js';

onScreen('analytics', main => {
  const list = items => h('ul', {}, ...items.map(t => h('li', { textContent: t })));
  main.append(h('p', { textContent: 'Only these can be exported. Other suggestions on the map are not available yet: they need an app change.' }),
    h('h3', { textContent: 'Case app analytics' }), list(REGISTRY.case.analytics.map(a => `${a.title ?? a.id} (${a.id}; ${a.modes.join(', ')})`)),
    h('p', { textContent: `A new disease can also use ${REGISTRY.case.newAnalytic}, built from its profile.` }),
    h('h3', { textContent: 'Cohort app disease modules' }), list(REGISTRY.cohort.analytics));
});

// Export of the drafted form as Case app files.
onScreen('analytics', main => {
  const questionnaire = get('questionnaire'), context = get('context'), status = h('p', { role: 'status' }), out = h('div');
  const go = h('button', { textContent: 'Export case files' });
  go.onclick = () => {
    out.replaceChildren(); status.textContent = '';
    try {
      if (!context?.confirmed || !questionnaire) throw new Error('Confirm a context and draft a form first.');
      const { pathway, profile, skipped } = exportCase(questionnaire, fromContext(context));
      const link = (name, value) => h('li', {}, h('a', { textContent: name, download: name, href: URL.createObjectURL(new Blob([`${JSON.stringify(value, null, 2)}\n`], { type: 'application/json' })) }));
      out.append(h('p', { textContent: 'Draft files. Codes may be unverified; check them under Package and publish.' }),
        h('ul', {}, link(`pathways-${pathway.key}.json`, pathway), link(`profiles-${profile.key}.json`, profile)),
        ...skipped.map(s => h('p', { textContent: `Not exported: ${s.text} (${s.why}).` })));
    } catch (e) { status.textContent = e.message; }
  };
  main.append(h('h3', { textContent: 'Case pathway and profile' }), go, status, out);
});

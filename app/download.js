// Download of the drafted package as a ZIP.
import { buildPackage } from './package-build.js';
import { fromContext } from './export-case.js';
import { zip } from './zip.js';
import { getRules, getConflicts } from './form-rules.js';
import { get, h, onScreen } from './store.js';

export async function draftPackage() {
  const context = get('context'), questionnaire = get('questionnaire');
  if (!context?.confirmed) throw new Error('Confirm a context first.');
  if (getConflicts()) throw new Error('Choose between the conflicting targets on the Combine screen first.');
  const options = fromContext(context, get('formName') ?? questionnaire?.title);
  return buildPackage({ id: options.key, questionnaire, rules: getRules(), options, connected: get('connected') ?? {} });
}

onScreen('analytics', main => {
  const status = h('p', { role: 'status' }), out = h('div');
  const go = h('button', { className: 'primary', textContent: 'Build download' });
  go.onclick = async () => {
    out.replaceChildren(); status.textContent = '';
    try {
      const { manifest, files, notes } = await draftPackage();
      const name = `${manifest.id}-${manifest.version}.zip`;
      out.append(h('a', { textContent: name, download: name, href: URL.createObjectURL(new Blob([zip(files)], { type: 'application/zip' })) }),
        h('p', { textContent: `Draft package, ${files.length} files. Imported data is not included.` }), ...notes.map(n => h('p', { textContent: n })));
    } catch (e) { status.textContent = e.message; }
  };
  main.append(h('h3', { textContent: 'Download package' }), go, status, out);
});

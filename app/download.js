// Download of the drafted package as a ZIP.
import { zip } from './zip.js';
import { draftPackage } from './draft.js';
import { h, onScreen } from './store.js';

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

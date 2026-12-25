import './settings.js';
import './codings-screen.js';
import './context.js';
import './map.js';
import './form.js';
import './combine-screen.js';
import './medicines-screen.js';
import './connected.js';
import './publish.js';
import './download.js';
import './download-emr.js';
import './data.js';
import './patient-screen.js';
import './rules-screen.js';
import './dryrun-screen.js';
import './analytics-screen.js';
import './library-screen.js';
import './market-screen.js';
// Hash-routed shell. A screen is [id, title, text, render?].
const screens = [
  ['settings', 'Settings', 'Connect your AI model.'],
  ['data', 'Data (optional)', 'Check a form against synthetic data.'],
  ['patient', 'Whole patient', 'Rank problems from de-identified records.'],
  ['context', 'Context', 'Draft, edit and confirm the clinical context.'],
  ['map', 'Map', 'Forms and analytics for the context.'],
  ['form', 'Form builder', 'Build and preview one form.'],
  ['combine', 'Combine', 'Merge forms for more than one condition.'],
  ['medicines', 'Medicines', 'Monitoring and contraindications for a medicine.'],
  ['rules', 'Rules', 'Alerts with their source and review status.'],
  ['analytics', 'Analytics and publish', 'Choose the analytics for the form, then publish a draft.'],
  ['test', 'Test', 'Alert dry run on imported data.'],
  ['library', 'Library', 'Analytics you have saved.'],
  ['marketplace', 'Marketplace', 'Published forms. Sync reads them; nothing is installed.']
];
const nav = document.querySelector('nav'), main = document.querySelector('main');

function show() {
  const [id, title, text] = screens.find(s => s[0] === location.hash.slice(1)) ?? screens[0];
  nav.replaceChildren(...screens.map(([i, t]) => {
    const a = Object.assign(document.createElement('a'), { href: `#${i}`, textContent: t });
    if (i === id) a.setAttribute('aria-current', 'page');
    return a;
  }));
  main.replaceChildren(Object.assign(document.createElement('h2'), { textContent: title }),
    Object.assign(document.createElement('p'), { textContent: text }));
  document.dispatchEvent(new CustomEvent('screen', { detail: { id, main } }));
}
addEventListener('hashchange', () => { show(); main.focus(); });
addEventListener('DOMContentLoaded', show);

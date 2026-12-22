// Alert dry run over the imported data. Nothing is sent or stored.
import { toPlanDefinition } from './rules.js';
import { dryRun } from './dryrun.js';
import { evaluate } from './vendor/fhirpath.js';
import { getRules } from './rules-screen.js';
import { data, table } from './data.js';
import { h, onScreen } from './store.js';

onScreen('test', main => {
  const rules = getRules();
  if (!rules.length) return main.append(h('p', {}, 'Add ', h('a', { href: '#rules', textContent: 'rules' }), ' first.'));
  if (!data.resources.length) return main.append(h('p', {}, 'Load synthetic ', h('a', { href: '#data', textContent: 'data' }), ' first.'));
  const rows = dryRun(toPlanDefinition(rules, { id: 'draft', title: 'Draft rules' }), data.resources, evaluate);
  main.append(h('p', { textContent: 'Patients per rule, by latest value. Units are not converted, so "Unit differs" was not checked.' }),
    table(['Rule', 'Level', 'Flagged', 'Not flagged', 'No data', 'Unit differs', 'Not a number', 'Review'],
      rows.map(r => [r.title, r.level, r.fired.length, r.clear.length, r.noData.length, r.unitDiffers.length, r.notANumber.length, r.evidence])));
});

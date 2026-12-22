// The charts shown under the form preview, from imported data or clearly labelled sample values.
import { chart, trendItems, trendPoints } from './chart.js';
import { data, patientPicker } from './data.js';
import { h } from './store.js';

export function trends(questionnaire) {
  const items = trendItems(questionnaire.item);
  if (!items.length) return [h('p', { textContent: 'No question is set to show a trend.' })];
  if (data.resources.length) return patientPicker(id => items.map(i => chart(i.text, trendPoints(i, data.resources, id))));
  const sample = [{ date: '2026-01-01', value: 1 }, { date: '2026-04-01', value: 3 }, { date: '2026-07-01', value: 2 }];
  return [h('p', { textContent: 'Sample shape only, not patient values. Load synthetic data to see real points.' }),
    ...items.map(i => chart(i.text, { points: sample, left: 0, unit: '' }))];
}

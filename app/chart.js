// Trend charts for questions set to "trend". Values in another unit are left out, never converted.
import { observationsFor } from './prefill.js';
import { dateOf } from './profile.js';
import { h } from './store.js';

export const CHART_URL = 'https://github.com/avi33tbtt/VibeRounds-Clinical-Extension-Infrastructure-VCEI/StructureDefinition/chart';
const ext = (item, end) => item.extension?.find(e => e.url.endsWith(end));

export const trendItems = (items = []) => items.flatMap(i => i.type === 'group' ? trendItems(i.item) : ext(i, '/chart')?.valueCode === 'trend' ? [i] : []);

export function trendPoints(item, resources, patient) {
  const want = ext(item, '/questionnaire-unit')?.valueCoding?.code;
  const all = item.code?.length ? observationsFor(resources, patient, item.code[0]) : [];
  const points = all.filter(o => typeof o.valueQuantity?.value === 'number' && dateOf(o) && (!want || (o.valueQuantity.code ?? o.valueQuantity.unit) === want))
    .map(o => ({ date: dateOf(o), value: o.valueQuantity.value })).sort((a, b) => a.date.localeCompare(b.date));
  return { points, left: all.length - points.length, unit: want ?? '' };
}

const svg = (tag, attrs, text) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text !== undefined) el.textContent = text;
  return el;
};

export function chart(title, { points, left, unit }) {
  const note = left ? ` ${left} value(s) left out: no number, date or matching unit.` : '';
  if (!points.length) return h('figure', {}, h('figcaption', { textContent: `${title}: no values to plot.${note}` }));
  const times = points.map(p => Date.parse(p.date)), values = points.map(p => p.value);
  const at = (v, list, from, to) => { const min = Math.min(...list), span = Math.max(...list) - min; return span ? from + (v - min) / span * (to - from) : (from + to) / 2; };
  const xy = points.map((p, i) => [at(times[i], times, 40, 280), at(p.value, values, 90, 20)]);
  const box = svg('svg', { viewBox: '0 0 320 120', role: 'img', 'aria-label': `${title} trend` });
  box.append(svg('polyline', { points: xy.map(p => p.join(',')).join(' '), fill: 'none', stroke: 'currentColor', 'stroke-width': 2 }),
    ...xy.flatMap(([x, y], i) => [svg('circle', { cx: x, cy: y, r: 3, fill: 'currentColor' }),
      svg('text', { x, y: y - 7, 'text-anchor': 'middle', 'font-size': 10, fill: 'currentColor' }, String(points[i].value))]),
    svg('text', { x: 4, y: 112, 'font-size': 10, fill: 'currentColor' }, points[0].date),
    svg('text', { x: 316, y: 112, 'font-size': 10, fill: 'currentColor', 'text-anchor': 'end' }, points.at(-1).date));
  return h('figure', {}, h('figcaption', { textContent: `${title}${unit ? ` (${unit})` : ''}.${note}` }), box);
}

// Whole-patient context from imported data: de-identify, show, ask consent, then send.
import { deidentify } from './deidentify.js';
import { promptFor, sendWithConsent } from './consent.js';
import { load } from './settings.js';
import { data, patientPicker } from './data.js';
import { h, set, drop, busy, onScreen } from './store.js';

// The person orders the problems. Nothing is generated until they pick one and confirm its context.
function rank(out, problems) {
  const move = (i, by) => { [problems[i], problems[i + by]] = [problems[i + by], problems[i]]; rank(out, problems); };
  const button = (textContent, onclick, disabled = false) => h('button', { textContent, onclick, disabled });
  out.replaceChildren(h('p', { textContent: 'LLM draft. Put the problems in your order, then start one.' }), h('ol', {}, ...problems.map((p, i) => h('li', {},
    h('strong', { textContent: p.name }), ` ${p.reason}`,
    h('ul', {}, ...p.forms.map(f => h('li', { textContent: `${f.name}: ${f.reason}` }))),
    button('Move up', () => move(i, -1), i === 0), button('Move down', () => move(i, 1), i === problems.length - 1),
    button('Start context', () => {
      drop('map'); drop('form');
      set('context', { query: p.name, title: p.name, codes: [], synonyms: [], assumptions: [], confirmed: false });
      location.hash = 'context';
    })))));
}

onScreen('patient', main => {
  if (!data.resources.length) return main.append(h('p', {}, 'Load synthetic data on the ', h('a', { href: '#data', textContent: 'Data screen' }), ' first.'));
  main.append(...patientPicker(id => {
    const { bundle, dropped } = deidentify(data.resources, id);
    const preview = h('textarea', { rows: 12, readOnly: true, value: promptFor(bundle) });
    const agree = h('input', { type: 'checkbox' }), send = h('button', { className: 'primary', textContent: 'Send to the model', disabled: true });
    const status = h('p', { role: 'status' }), out = h('div');
    agree.onchange = () => { send.disabled = !agree.checked; };
    send.onclick = () => busy(send, status, async () => {
      const answer = await sendWithConsent(load(), preview.value, agree.checked);
      rank(out, answer.problems);
    });
    return [h('p', { textContent: `Names, ids, free text and full dates are removed. ${dropped} records without a standard code were left out. Check the text: rare details can still identify a person.` }),
      h('label', {}, 'Exactly what will be sent', preview), h('label', {}, agree, ' I have read this and agree to send it'), send, status, out];
  }));
});

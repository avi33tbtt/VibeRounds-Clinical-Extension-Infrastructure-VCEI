// Whole-patient context from imported data: de-identify, show, ask consent, then send.
import { deidentify } from './deidentify.js';
import { promptFor, sendWithConsent } from './consent.js';
import { load } from './settings.js';
import { data, patientPicker } from './data.js';
import { h, busy, onScreen } from './store.js';

onScreen('patient', main => {
  if (!data.resources.length) return main.append(h('p', {}, 'Load synthetic data on the ', h('a', { href: '#data', textContent: 'Data screen' }), ' first.'));
  main.append(...patientPicker(id => {
    const { bundle, dropped } = deidentify(data.resources, id);
    const preview = h('textarea', { rows: 12, readOnly: true, value: promptFor(bundle) });
    const agree = h('input', { type: 'checkbox' }), send = h('button', { textContent: 'Send to the model', disabled: true });
    const status = h('p', { role: 'status' }), out = h('div');
    agree.onchange = () => { send.disabled = !agree.checked; };
    send.onclick = () => busy(send, status, async () => {
      const answer = await sendWithConsent(load(), preview.value, agree.checked);
      out.replaceChildren(...answer.problems.map(p => h('p', { textContent: `${p.name}: ${p.reason}` })));
    });
    return [h('p', { textContent: `Names, ids, free text and full dates are removed. ${dropped} records without a standard code were left out. Check the text: rare details can still identify a person.` }),
      h('label', {}, 'Exactly what will be sent', preview), h('label', {}, agree, ' I have read this and agree to send it'), send, status, out];
  }));
});

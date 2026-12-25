// Rules belong to one form. 'current' is the id of the form in 'questionnaire'; rules and
// unresolved conflicts are kept under that id. Before any form exists there is a separate loose list.
import { get, set, drop } from './store.js';

export const currentForm = () => get('current') ?? '';
const slot = (name, id) => id ? `${name}.${id}` : name;

export const getRules = (id = currentForm()) => get(slot('rules', id)) ?? [];
export const setRules = (rules, id = currentForm()) => set(slot('rules', id), rules);
export const getConflicts = (id = currentForm()) => get(slot('conflicts', id)) ?? 0;
export const setConflicts = (count, id = currentForm()) => set(slot('conflicts', id), count);

// Which analytics go with a form: { case: false | true | [part ids], cohort: false | true }.
export const getConnected = (id = currentForm()) => get(slot('connected', id)) ?? {};
export const setConnected = (value, id = currentForm()) => set(slot('connected', id), value);

export function openForm(id, questionnaire, name) {
  set('current', id); set('questionnaire', questionnaire); set('formName', name);
}

// A context change drops the drafted forms, so their rules and compiled output go too.
export function dropDraftedForms() {
  if (currentForm().startsWith('form.')) { drop('current'); drop('questionnaire'); }
  drop('form'); drop('rules.form.'); drop('conflicts.form.'); drop('suggested.form.'); drop('connected.form.'); drop('guide.form.');
}

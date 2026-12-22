// Small demo forms to try merging. Drafts to exercise the software, not clinical content.
import { compile, withIds } from './questionnaire.js';

const lab = (text, code, unit) => ({ text, type: 'decimal', unit, system: 'http://loinc.org', code });
const form = (title, items) => compile(withIds({ title, groups: [{ title: 'Measurements', items }] }));
const weight = lab('Weight', '29463-7', 'kg'), sbp = lab('Systolic pressure', '8480-6', 'mm[Hg]'), egfr = lab('eGFR', '33914-3', 'mL/min/{1.73_m2}');

export const EXAMPLES = {
  'Type 2 diabetes (demo)': form('Type 2 diabetes (demo)', [lab('HbA1c', '4548-4', '%'), weight, sbp, egfr]),
  'Hypertension (demo)': form('Hypertension (demo)', [sbp, lab('Diastolic pressure', '8462-4', 'mm[Hg]'), weight, egfr, lab('Potassium', '2823-3', 'mmol/L')])
};

// Demo DM2 rules. The thresholds are LLM drafts to exercise the software, not clinical advice.
const loinc = code => ({ system: 'http://loinc.org', code });
const rule = (id, title, code, unit, op, value, level, message) => ({ id, title, code: loinc(code), unit, op, value, level, message });
export const DM2_RULES = [
  rule('fpg-low', 'Very low fasting glucose', '1558-6', 'mg/dL', '<', 54, 'critical', 'Fasting glucose below the demo critical limit.'),
  rule('fpg-high', 'High fasting glucose', '1558-6', 'mg/dL', '>=', 250, 'warning', 'Fasting glucose above the demo warning limit.'),
  rule('hba1c-high', 'High HbA1c', '4548-4', '%', '>=', 9, 'warning', 'HbA1c above the demo warning limit.'),
  rule('sbp-high', 'Very high systolic pressure', '8480-6', 'mm[Hg]', '>=', 180, 'critical', 'Systolic pressure above the demo critical limit.'),
  rule('egfr-low', 'Low eGFR', '33914-3', 'mL/min/{1.73_m2}', '<', 60, 'info', 'eGFR below the demo information limit.')
];

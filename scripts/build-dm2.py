# Writes the hand-made DM2 monitoring form and refreshes its manifest. Run: python3 scripts/build-dm2.py
import json, hashlib, pathlib
d = pathlib.Path('packages/dm2-monitoring')
SDC = 'http://hl7.org/fhir/uv/sdc/StructureDefinition/'
LOINC, UCUM = 'http://loinc.org', 'http://unitsofmeasure.org'
def item(link, text, code, unit, typ='decimal', extra=()):
    return {'linkId': link, 'text': text, 'type': typ,
            'code': [{'system': LOINC, 'code': code}],
            'extension': [{'url': 'http://hl7.org/fhir/StructureDefinition/questionnaire-unit',
                           'valueCoding': {'system': UCUM, 'code': unit, 'display': unit}},
                          {'url': SDC + 'sdc-questionnaire-observationExtract', 'valueBoolean': True}, *extra]}
def group(link, text, items):
    return {'linkId': link, 'text': text, 'type': 'group', 'item': items}
bmi = ("(%resource.repeat(item).where(linkId='weight').answer.value / "
       "(%resource.repeat(item).where(linkId='height').answer.value / 100).power(2)).round(1)")
q = {'resourceType': 'Questionnaire', 'id': 'dm2-monitoring',
     'url': 'https://github.com/avi33tbtt/VibeRounds-Clinical-Extension-Infrastructure-VCEI/Questionnaire/dm2-monitoring',
     'version': '0.1.0', 'name': 'Dm2Monitoring', 'title': 'Type 2 diabetes monitoring (demo draft)',
     'status': 'draft', 'experimental': True, 'subjectType': ['Patient'],
     'description': 'Prototype. Synthetic data only. Not clinically reviewed. Codes not yet verified on a terminology server.',
     'item': [
       group('glycaemia', 'Glycaemia', [item('hba1c', 'HbA1c', '4548-4', '%'),
                                        item('fpg', 'Fasting glucose', '1558-6', 'mg/dL')]),
       group('bp', 'Blood pressure', [item('sbp', 'Systolic', '8480-6', 'mm[Hg]'),
                                      item('dbp', 'Diastolic', '8462-4', 'mm[Hg]')]),
       group('body', 'Body measures', [item('weight', 'Weight', '29463-7', 'kg'), item('height', 'Height', '8302-2', 'cm'),
         {**item('bmi', 'Body mass index', '39156-5', 'kg/m2', extra=[{'url': SDC + 'sdc-questionnaire-calculatedExpression',
             'valueExpression': {'language': 'text/fhirpath', 'expression': bmi}}]), 'readOnly': True}]),
       group('kidney', 'Kidney and lipids', [item('egfr', 'eGFR', '33914-3', 'mL/min/{1.73_m2}'),
                                             item('uacr', 'Urine albumin/creatinine ratio', '9318-7', 'mg/g'),
                                             item('ldl', 'LDL cholesterol', '18262-6', 'mg/dL')])]}
(d / 'questionnaire.json').write_text(json.dumps(q, indent=1) + '\n')
def entry(path, role):
    b = (d / path).read_bytes()
    return {'path': path, 'role': role, 'sha256': hashlib.sha256(b).hexdigest(), 'bytes': len(b)}
files = [('questionnaire.json', 'questionnaire'), ('rules.json', 'rules'), ('tests/patients.ndjson', 'test'), ('tests/expected.json', 'test'), ('case/pathway.json', 'case'), ('case/profile.json', 'case'), ('cohort/module.json', 'cohort'), ('cohort/rules.json', 'cohort')]
(d / 'manifest.json').write_text(json.dumps({'format': 'vcei-package/1', 'id': 'dm2-monitoring', 'version': '0.2.0', 'status': 'draft',
  'links': {'case': {'pathway': 'vcei-dm2', 'profile': 'vcei-dm2'}, 'cohort': {'module': 'vcei-dm2'}},
  'files': [entry(p, r) for p, r in files if (d / p).exists()]}, indent=1) + '\n')

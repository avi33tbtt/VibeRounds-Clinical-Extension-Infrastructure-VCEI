# Writes the blank insulin order set. Every dose and threshold is left for a clinician or hospital protocol.
import json, hashlib, pathlib
d = pathlib.Path('packages/insulin-order-set')
d.mkdir(exist_ok=True)
def item(link, text, typ='string', **more): return {'linkId': link, 'text': text, 'type': typ, **more}
def dose(link, text):
    return item(link, text, 'decimal', extension=[{'url': 'http://hl7.org/fhir/StructureDefinition/questionnaire-unit',
        'valueCoding': {'system': 'http://unitsofmeasure.org', 'code': '[iU]', 'display': 'units'}}])
def group(link, text, items, **more): return item(link, text, 'group', item=items, **more)
q = {'resourceType': 'Questionnaire', 'id': 'insulin-order-set',
     'url': 'https://github.com/avi33tbtt/VibeRounds-Clinical-Extension-Infrastructure-VCEI/Questionnaire/insulin-order-set',
     'version': '0.1.0', 'name': 'InsulinOrderSet', 'title': 'Subcutaneous insulin order set (blank template, LLM draft)',
     'status': 'draft', 'experimental': True, 'subjectType': ['Patient'],
     'description': 'Prototype. Not for clinical use. A clinician or hospital protocol fills every dose and threshold. Nothing is calculated.',
     'item': [
       item('note', 'LLM draft, not reviewed. Do not order correction insulin alone (sliding scale only). This form calculates no dose.', 'display'),
       item('protocol', 'Hospital protocol name and version'),
       group('basal', 'Basal insulin', [item('basal-insulin', 'Insulin'), dose('basal-dose', 'Dose'), item('basal-time', 'Time')]),
       group('prandial', 'Prandial insulin', [item('prandial-insulin', 'Insulin'), dose('breakfast-dose', 'Breakfast dose'),
             dose('lunch-dose', 'Lunch dose'), dose('dinner-dose', 'Dinner dose'), item('prandial-hold', 'When to hold', 'text')]),
       group('correction', 'Correction insulin (with basal, not alone)', [item('correction-insulin', 'Insulin'),
             group('correction-row', 'Correction step', [item('glucose-from', 'Glucose from (state units)'),
                   item('glucose-to', 'Glucose to (state units)'), dose('correction-dose', 'Additional dose')], repeats=True)]),
       group('hypo', 'Hypoglycaemia actions', [item('hypo-threshold', 'Act when glucose is below (state units)'),
             item('hypo-treatment', 'Treatment', 'text'), item('hypo-recheck', 'When to recheck', 'text'),
             item('hypo-notify', 'Whom to notify')]),
       item('prescriber', 'Ordering clinician'), item('ordered', 'Date and time of order', 'dateTime')]}
(d / 'questionnaire.json').write_text(json.dumps(q, indent=1) + '\n')
b = (d / 'questionnaire.json').read_bytes()
(d / 'manifest.json').write_text(json.dumps({'format': 'vcei-package/1', 'id': 'insulin-order-set', 'version': '0.1.0', 'status': 'draft',
  'files': [{'path': 'questionnaire.json', 'role': 'questionnaire', 'sha256': hashlib.sha256(b).hexdigest(), 'bytes': len(b)}]}, indent=1) + '\n')

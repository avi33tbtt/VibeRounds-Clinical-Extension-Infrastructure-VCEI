"""Browser check of the authoring flow with a stubbed model: python3 test/flow_check.py"""
import json, subprocess, sys, time
from playwright.sync_api import sync_playwright

CARD = {'title': 'Type 2 diabetes', 'codes': [{'system': 'http://snomed.info/sct', 'code': '44054006', 'display': 'T2DM'}], 'synonyms': ['T2DM'], 'assumptions': ['Adult']}
MAP = {'emrForms': [{'name': 'Monitoring', 'reason': 'Follow up'}], 'phrForms': [{'name': 'Glucose log', 'reason': 'Home'}],
       'caseAnalytics': [{'name': 'HbA1c trend', 'reason': 'Control'}], 'cohortAnalytics': [{'name': 'At goal', 'reason': 'Quality'}]}
FORM = {'title': 'Monitoring', 'groups': [{'title': 'Body', 'items': [
    {'text': 'Weight', 'type': 'decimal', 'unit': 'kg', 'system': 'http://loinc.org', 'code': '29463-7'},
    {'text': 'Smoker', 'type': 'boolean'}]}]}

def run(steps):
    srv = subprocess.Popen(['node', 'server.js'], env={'PORT': '3998', 'PATH': __import__('os').environ['PATH']}, stdout=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as p:
            b = p.chromium.launch(); g = b.new_page(); errors = []; calls = []
            g.on('pageerror', lambda e: errors.append(str(e)))
            def model(route):
                prompt = route.request.post_data_json['messages'][1]['content']
                calls.append(prompt)
                reply = {'notes': ['Map GLU-F']} if prompt.startswith('Data summary') else CARD if prompt.startswith('Context card') else MAP if prompt.startswith('Map') else FORM
                route.fulfill(json={'choices': [{'message': {'content': json.dumps(reply)}}]}, headers={'access-control-allow-origin': '*'})
            g.route('https://openrouter.ai/**', model)
            g.goto('http://127.0.0.1:3998/#settings')
            g.fill('#key', 'sk-test'); g.fill('#model', 'test/model'); g.click('#save')
            def screen(name):
                g.click(f'nav >> text="{name}"')
            screen('Context'); g.fill('#disease', 'type 2 diabetes'); g.click('text=Draft context card')
            g.fill('#synonyms', 'T2DM\nDM2'); g.click('text=Confirm context'); g.wait_for_selector('text=Context confirmed')
            g.reload(); assert g.input_value('#synonyms') == 'T2DM\nDM2'
            if steps >= 2:
                screen('Map'); g.click('text=Draft map'); g.wait_for_selector('text=Glucose log')
                assert len(calls) == 2, 'no form is generated until an item is opened'
                assert g.locator('main h3').count() == 4
            if steps >= 3:
                g.click('button:text("Monitoring")'); g.wait_for_selector('h2:text("Form builder")')
                g.wait_for_selector('text=Valid FHIR structure is not checked here' if False else 'text=LLM draft')
                q = g.evaluate("JSON.parse(sessionStorage.getItem('vcei.questionnaire'))")
                assert q['resourceType'] == 'Questionnaire' and len(q['item'][0]['item']) == 2 and len(calls) == 3
            if steps >= 4:
                f = g.frame_locator('iframe'); f.locator('text=Weight').wait_for()
                g.locator('[aria-label="Question"]').first.fill('Body weight today'); g.keyboard.press('Tab')
                f.locator('text=Body weight today').wait_for()
                g.locator('button:text("Remove")').last.click(); f.locator('text=Smoker').wait_for(state='detached')
                g.click('text=Add question'); f.locator('text=New question').wait_for()
                sel = g.locator('fieldset label:has-text("Chart") select').first
                assert sel.input_value() == 'trend'
                g.wait_for_selector('figcaption:has-text("Body weight today")')
                sel.select_option('none'); g.wait_for_selector('text=No question is set to show a trend')
                assert sel.input_value() == 'none'
            if steps >= 5:
                ok = lambda r: r.fulfill(json={'parameter': [{'name': 'result', 'valueBoolean': '0-0' not in r.request.url}]}, headers={'access-control-allow-origin': '*'})
                g.route('https://tx.fhir.org/**', ok)
                g.fill('fieldset:has([aria-label="Question"]) >> nth=0 >> label:has-text("Code") >> nth=-1 >> input', '0-0'); g.keyboard.press('Tab')
                g.click('button:text-is("Verify codes")'); g.wait_for_selector('text=FALSE CODE')
                screen('Analytics and publish'); g.click('text=Verify all codes'); g.wait_for_selector('text=Publishing is blocked')
                g.wait_for_selector('text=0-0 is FALSE')
            if steps >= 6:
                import glob
                screen('Data (optional)'); g.set_input_files('#files', sorted(glob.glob('test/fixtures/synthetic/*'))); g.click('text=Load files')
                g.wait_for_selector('text=14 records in memory.'); g.wait_for_selector('td:text("4548-4")'); g.wait_for_selector('text=MIXED UNITS'); g.wait_for_selector('h3:text("Pre-fill preview")'); g.wait_for_selector('td:text("no data")')
                n = len(calls); assert g.locator('text=Send summary').is_disabled()
                g.check('text=I have read this'); g.click('text=Send summary'); g.wait_for_selector('li:text("Map GLU-F")')
                assert len(calls) == n + 1 and 'p1' not in calls[-1] and 'GLU-F' not in calls[-1]
            assert not errors, errors
            b.close()
    finally:
        srv.terminate(); srv.wait()
    print('flow check OK, steps', steps)

if __name__ == "__main__":
    run(int(sys.argv[1]) if len(sys.argv) > 1 else 6)

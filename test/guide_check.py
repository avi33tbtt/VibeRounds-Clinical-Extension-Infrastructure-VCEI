"""Guided steps in Chromium, draft to publish, with a stubbed model, terminology server and GitHub: python3 test/guide_check.py"""
import base64, json, os, subprocess, time
from playwright.sync_api import sync_playwright
from flow_check import CARD, MAP, FORM

CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}

def main():
    srv = subprocess.Popen(['node', 'server.js'], env={'PORT': '3997', 'PATH': os.environ['PATH']}, stdout=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as p:
            b = p.chromium.launch(); g = b.new_page(); errors = []; posts = []
            g.on('pageerror', lambda e: errors.append(str(e)))
            def model(route):
                prompt = route.request.post_data_json['messages'][1]['content']
                reply = CARD if prompt.startswith('Context card') else MAP if prompt.startswith('Map') else FORM
                route.fulfill(json={'choices': [{'message': {'content': json.dumps(reply)}}]}, headers=CORS)
            def github(route):
                r = route.request
                if r.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
                path = r.url.split('/repos/', 1)[1].split('/', 2)[2].split('?')[0]
                if r.method == 'POST': posts.append((path, r.post_data_json))
                main = base64.b64encode(json.dumps({'files': []}).encode()).decode()
                reply = ({'object': {'sha': 'h'}} if path.startswith('git/ref/') else {'tree': {'sha': 't'}} if path == 'git/commits/h'
                         else {'content': main} if path.startswith('contents/') else {'sha': 'n', 'number': 7, 'html_url': 'https://example.test/pr/7'})
                route.fulfill(json=reply, headers=CORS)
            g.route('https://openrouter.ai/**', model)
            g.route('https://api.github.com/**', github)
            g.route('https://tx.fhir.org/**', lambda r: r.fulfill(json={'parameter': [{'name': 'result', 'valueBoolean': True}]}, headers=CORS))
            g.goto('http://127.0.0.1:3997/#settings')
            g.fill('#key', 'sk-test'); g.fill('#model', 'test/model'); g.click('#save')
            g.click('nav >> text="Context"'); g.fill('#disease', 'type 2 diabetes'); g.click('text=Draft context card')
            g.click('text=Confirm context'); g.wait_for_selector('text=Context confirmed')
            g.click('nav >> text="Map"'); g.click('text=Draft map'); g.click('button:text("Monitoring")')
            step = lambda i: g.locator(f'.guide li[data-step="{i}"]')
            def state(i, word): step(i).locator(f'.state:text-matches("{word}$")').wait_for()
            state('rules', 'To do'); state('publish', 'Blocked'); state('merge', 'Blocked')
            assert step('rules').get_attribute('aria-current') == 'step'
            g.click('text=Skip rules'); state('rules', 'Skipped')
            g.click('text=Include case analytics'); state('case', 'Done')
            g.click('text=Skip cohort analytics'); state('cohort', 'Skipped')
            # Create: preview, what is left out and why, title and parts.
            g.click('text=Edit case analytics')
            panel = step('case').locator('.analytics-panel')
            panel.locator('text=Weight (kg, LOINC 29463-7)').wait_for(); panel.locator('text=Smoker: no LOINC code.').wait_for()
            panel.locator('label:has-text("Problems") input').uncheck()
            panel.locator('text=Shows: Snapshot, Latest values, Labs and vitals, Medications.').wait_for()
            g.fill('#guide-case-title', 'My weight review')
            g.click('text=Create cohort analytics'); step('cohort').locator('.analytics-panel').wait_for()  # first click after typing counts
            assert g.input_value('#guide-case-title') == 'My weight review'
            g.screenshot(path='/tmp/guide-panels.png', full_page=True)
            g.click('text=Close cohort analytics'); state('cohort', 'Skipped')
            assert g.locator('.guide button:text-is("Publish draft")').is_disabled()
            g.click('.guide >> text=Next: Verify codes'); g.click('.guide >> text=Verify all codes')
            step('codes').locator('text=Smoker (no code').wait_for()
            g.locator('fieldset:has([aria-label="Question"])').nth(1).locator('label:has-text("Code system") input').fill(''); g.keyboard.press('Tab')
            state('codes', 'Done')
            # A saved analytic made without a form is ticked next to Publish.
            g.evaluate('''sessionStorage.setItem("vcei.items", JSON.stringify([{id: "vcei-t2d-gaps", scope: "case", title: "Care gaps", disease: "Type 2 diabetes", runsAs: ["care-gaps"], status: "ready"}]))''')
            g.locator('[aria-label="Question"]').first.fill('Body weight'); g.keyboard.press('Tab')
            g.check('#guide-pick-case-vcei-t2d-gaps')
            g.fill('#guide-token', 'fake-token'); g.click('.guide button:text-is("Publish draft")'); state('publish', 'Done'); state('merge', 'To do')
            assert step('merge').locator('a').get_attribute('href') == 'https://example.test/pr/7'
            tree = next(body for path, body in posts if path == 'git/trees')['tree']
            paths = [e['path'] for e in tree]
            assert 'fhir/analytics/case-vcei-t2d-gaps.json' in paths, paths
            assert any('/case/pathways/' in x for x in paths) and not any('/cohort/' in x for x in paths), paths
            sent = json.dumps(posts)
            assert 'My weight review' in sent and 'problem-list' not in sent
            assert 'fake-token' not in g.evaluate('JSON.stringify(sessionStorage)')
            g.set_viewport_size({'width': 360, 'height': 800})
            assert g.evaluate('document.documentElement.scrollWidth <= 360')
            assert g.locator('.analytics-panel').count() == 1
            g.locator('.guide').screenshot(path='/tmp/guide.png')
            g.locator('[aria-label="Question"]').first.fill('Body weight today'); g.keyboard.press('Tab'); state('publish', 'To do')
            # With no form at all, the Analytics screen publishes the ticked analytic alone.
            g.evaluate('["questionnaire", "current", "selected"].forEach(k => sessionStorage.removeItem("vcei." + k))')
            g.evaluate('Object.keys(sessionStorage).filter(k => k.startsWith("vcei.form.")).forEach(k => sessionStorage.removeItem(k))')
            posts.clear()
            g.click('nav >> text="Library"'); g.click('nav >> text="Form builder"'); g.click('main >> a:text("Analytics and publish")')
            assert g.is_checked('#publish-pick-case-vcei-t2d-gaps')
            g.fill('#token', 'fake-token'); g.click('main button:text-is("Publish draft")'); g.wait_for_selector('main >> text=Pull request #7')
            paths = [e['path'] for path, body in posts if path == 'git/trees' for e in body['tree']]
            assert paths == ['fhir/analytics/case-vcei-t2d-gaps.json', 'fhir/manifest.json', 'catalog.json'], paths
            assert not errors, errors
            b.close()
    finally:
        srv.terminate(); srv.wait()
    print('guide check OK')

main()

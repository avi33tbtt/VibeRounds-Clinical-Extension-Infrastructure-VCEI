"""Open a published FHIR form in Chromium, export it unchanged, then edit it.
python3 test/market_open_check.py <marketplace clone>"""
import io, os, subprocess, sys, time, zipfile
from playwright.sync_api import sync_playwright

def main(clone):
    srv = subprocess.Popen(['node', 'server.js'], env={'PORT': '3995', 'PATH': os.environ['PATH']}, stdout=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as p:
            b = p.chromium.launch(); g = b.new_page(); errors = []
            g.on('pageerror', lambda e: errors.append(str(e)))
            read = lambda path: open(os.path.join(clone, path), 'rb').read()
            g.route('https://raw.githubusercontent.com/**', lambda r: r.fulfill(body=read(r.request.url.split('/main/', 1)[1]), headers={'access-control-allow-origin': '*'}))
            g.goto('http://127.0.0.1:3995/#marketplace')
            g.click('main button:text-is("Sync")')
            g.click('main button:text-is("Open")')
            g.wait_for_selector('main >> text=Opened from the Marketplace')

            def export():
                g.goto('http://127.0.0.1:3995/#analytics')
                g.click('main button:text-is("Build download")')
                with g.expect_download() as got: g.click('main a[download$=".zip"]')
                z = zipfile.ZipFile(got.value.path())
                return {n: z.read(n) for n in z.namelist()}

            files = export()
            assert sorted(files) == ['manifest.json', 'questionnaire.json', 'rules.json'], files.keys()
            for name, body in files.items(): assert body == read(f'fhir/forms/dm2-monitoring/{name}'), name

            g.goto('http://127.0.0.1:3995/#form')
            q = g.locator('main input[aria-label="Question"]').first
            q.fill('HbA1c edited'); q.press('Tab')
            g.set_viewport_size({'width': 360, 'height': 800})
            assert g.evaluate('document.documentElement.scrollWidth <= 360')
            edited = export()
            assert b'HbA1c edited' in edited['questionnaire.json']
            assert edited['rules.json'] == read('fhir/forms/dm2-monitoring/rules.json')
            assert not errors, errors
            b.close()
    finally:
        srv.terminate(); srv.wait()
    print('market open check OK')

main(sys.argv[1])

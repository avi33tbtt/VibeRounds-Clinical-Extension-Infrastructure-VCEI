"""Marketplace screen in Chromium: python3 test/market_check.py [marketplace clone]. Without a clone it syncs for real."""
import os, subprocess, sys, time
from playwright.sync_api import sync_playwright

def main(clone=None):
    srv = subprocess.Popen(['node', 'server.js'], env={'PORT': '3996', 'PATH': os.environ['PATH']}, stdout=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as p:
            proxy = os.environ.get('HTTPS_PROXY')
            b = p.chromium.launch(**({'proxy': {'server': proxy, 'bypass': '127.0.0.1'}} if proxy and not clone else {}))
            g = b.new_page(); errors = []; bad = []
            g.on('pageerror', lambda e: errors.append(str(e)))
            def stub(route):
                path = route.request.url.split('/main/', 1)[1]
                body = open(os.path.join(clone, path), 'rb').read()
                route.fulfill(body=body + (b' ' if path in bad else b''), headers={'access-control-allow-origin': '*'})
            if clone: g.route('https://raw.githubusercontent.com/**', stub)
            g.goto('http://127.0.0.1:3996/#marketplace')
            g.click('main button:text-is("Sync")'); g.wait_for_selector('main >> text=EMR forms')
            print(g.inner_text('main'))
            g.set_viewport_size({'width': 360, 'height': 800})
            assert g.evaluate('document.documentElement.scrollWidth <= 360')
            if clone:
                bad.append('emr/forms/dm2-monitoring/0.2.0.json')
                g.click('main button:text-is("Sync")'); g.wait_for_selector('main >> text=does not match its checksum')
                assert 'EMR forms' not in g.inner_text('main')
            assert not errors, errors
            b.close()
    finally:
        srv.terminate(); srv.wait()
    print('market check OK')

main(*sys.argv[1:2])

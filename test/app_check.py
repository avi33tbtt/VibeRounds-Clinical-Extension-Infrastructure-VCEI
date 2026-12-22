"""Browser check, run from the repo root: python3 test/app_check.py (needs Playwright and Chromium)."""
import functools, threading, http.server
from playwright.sync_api import sync_playwright

h = functools.partial(http.server.SimpleHTTPRequestHandler, directory='app')
h.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h)
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_port}/'
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(); errors = []
    g.on('pageerror', lambda e: errors.append(str(e)))
    g.goto(url)
    assert g.locator('nav a').count() == 10 and g.locator('h2').inner_text() == 'Settings'
    g.click('text=Context'); assert g.locator('h2').inner_text() == 'Context' and g.url.endswith('#context')
    g.reload(); assert g.locator('h2').inner_text() == 'Context'
    g.set_viewport_size({'width': 360, 'height': 700})
    assert g.evaluate('document.documentElement.scrollWidth') <= 360
    assert not errors, errors
    b.close()
print('app check OK')

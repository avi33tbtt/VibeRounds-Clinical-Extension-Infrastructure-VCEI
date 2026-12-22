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
    g.click('nav >> text=Context'); g.wait_for_selector('h2:text("Context")'); assert g.locator('h2').inner_text() == 'Context' and g.url.endswith('#context')
    g.reload(); assert g.locator('h2').inner_text() == 'Context'
    g.set_viewport_size({'width': 360, 'height': 700})
    assert g.evaluate('document.documentElement.scrollWidth') <= 360
    logs = []; g.on('console', lambda m: logs.append(m.text))
    status = [200]
    g.route('https://openrouter.ai/**', lambda r: r.fulfill(status=status[0], json={'choices': [{}]}, headers={'access-control-allow-origin': '*'}))
    g.goto(url + '#settings')
    g.fill('#key', 'sk-test-SECRET'); g.fill('#model', 'test/model'); g.click('#save')
    stored = "[sessionStorage.getItem('vcei.llm'), localStorage.getItem('vcei.llm')]"
    s, l = g.evaluate(stored); assert 'SECRET' in s and l is None
    g.click('#test'); g.wait_for_selector('text=Connection works.')
    status[0] = 401; g.click('#test'); g.wait_for_selector('text=OpenRouter answered 401')
    g.check('#remember'); g.click('#save'); assert g.evaluate(stored)[0] is None
    g.click('#clear'); assert g.evaluate(stored) == [None, None]
    assert not any('SECRET' in t for t in logs)
    assert not errors, errors
    b.close()
print('app check OK')

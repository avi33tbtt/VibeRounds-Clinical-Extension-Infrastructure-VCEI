"""Installs the DM2 case files in a real Case app and runs them on the synthetic test patients.
Usage, from the repo root: python3 scripts/verify-case-app.py <case app> <marketplace clone> <URL of an EMPTY throwaway Postgres database>
Run `npm ci` in the Case app first. Nothing is published."""
import json, hashlib, shutil, subprocess, time, os, pathlib, sys, tempfile, urllib.request, urllib.error
CASE, MARKET, DB = sys.argv[1:4]
TMP = pathlib.Path(tempfile.mkdtemp())
src=TMP/'market'
shutil.copytree(MARKET,src,ignore=shutil.ignore_patterns('.git'))
m=json.loads((src/'fhir/manifest.json').read_text())
for kind,role in [('pathway','template'),('profile','profile')]:
    b=pathlib.Path(f'packages/dm2-monitoring/case/{kind}.json').read_bytes()
    path=f'fhir/case/{kind}s/vcei-dm2.json'; (src/path).write_bytes(b)
    m['files'].append({'path':path,'role':role,'sha256':hashlib.sha256(b).hexdigest(),'bytes':len(b)})
(src/'fhir/manifest.json').write_text(json.dumps(m,indent=2))
env={'PATH':os.environ['PATH'],'DATABASE_URL':DB,'AUTH_DISABLED':'true','REQUIRE_READONLY':'false','IMPORT_PASSWORD':'local-test-only','PORT':'3056','MARKET_DATA_DIR':str(TMP/'data'),'MARKETPLACE_DIR':str(src)}
def start():
    p=subprocess.Popen(['node','server.js'],cwd=CASE,env=env,stdout=open(TMP/'app.log','a'),stderr=subprocess.STDOUT)
    for _ in range(60):
        time.sleep(0.5)
        try: urllib.request.urlopen('http://127.0.0.1:3056/api/templates'); return p
        except urllib.error.HTTPError: return p
        except Exception: pass
    raise SystemExit('server did not start')
def call(path,body=None):
    r=urllib.request.Request('http://127.0.0.1:3056'+path,data=None if body is None else json.dumps(body).encode(),headers={'content-type':'application/json','x-import-password':'local-test-only'})
    try: return json.load(urllib.request.urlopen(r))
    except urllib.error.HTTPError as e: return {'status':e.code,**json.loads(e.read() or b'{}')}
p=start()
try:
    assert call('/api/market/sync',{}).get('success')
    for kind in ['pathway','profile']:
        r=call('/api/market/install',{'kind':kind,'id':'vcei-dm2'}); assert r.get('success'), r
    p.terminate(); p.wait(); p=start()   # the app builds a profile's analytic at start
    res=[json.loads(l) for l in open('packages/dm2-monitoring/tests/patients.ndjson')]
    for x in [r for r in res if r['resourceType']=='Patient']:
        res.append({'resourceType':'Condition','subject':{'reference':'Patient/'+x['id']},'code':{'coding':[{'system':'http://snomed.info/sct','code':'44054006','display':'Type 2 diabetes mellitus'}]},'onsetDateTime':'2020-01-01'})
    for i,r in enumerate(res): r.setdefault('id',f'r{i}')
    r=call('/api/import-fhir',{'bundle':{'resourceType':'Bundle','type':'collection','entry':[{'resource':x} for x in res]},'batchId':'vcei-test','attested':True}); assert r.get('success'), r
    listed=call('/api/templates'); assert any(t['key']=='vcei-dm2' for t in listed['templates']) and not listed['errors'], listed['errors']
    h=call('/api/cases/handoff',{'scope':'batch:vcei_test','patientIds':[r['id'] for r in res if r['resourceType']=='Patient']})
    keys=h.get('keys',[])
    for mode in ['v4','v2']:
        out=call('/api/templates/run',{'id':'vcei-dm2','cases':keys,'mode':mode}); assert out.get('success'), out
        sections={s['id']:s for s in out['result']['sections']}
        assert '5 step(s) ran and 0 did not' in sections['summary']['text'], sections['summary']['text']
        table=sections['s3-overview']; cols=table.get('columns') or table['cols']
        col='Latest HbA1c (%)' if mode=='v4' else 'Highest HbA1c (undated, %)'
        got={r[0]:r[cols.index(col)] for r in table['rows']}
        assert got=={'t-normal':6.5,'t-warning':9.5,'t-critical':11,'t-missing':None,'t-other-unit':None}, got
        print(mode,'ran; HbA1c matches the test patients')
    print('case app check OK')
finally: p.terminate()

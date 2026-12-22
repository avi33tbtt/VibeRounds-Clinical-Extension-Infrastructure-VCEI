"""Installs the DM2 cohort files in a real Cohort app and runs them on the synthetic test patients.
Usage, from the repo root: python3 scripts/verify-cohort-app.py <cohort app> <marketplace clone> <URL of an EMPTY throwaway Postgres database>
Run `npm ci` in the Cohort app first. Nothing is published."""
import json, hashlib, shutil, subprocess, time, os, pathlib, sys, tempfile, urllib.request, urllib.error
COHORT, MARKET, DB = sys.argv[1:4]
TMP = pathlib.Path(tempfile.mkdtemp())
src=TMP/'market'
shutil.copytree(MARKET,src,ignore=shutil.ignore_patterns('.git'))
m=json.loads((src/'fhir/manifest.json').read_text())
for name,path,role in [('module','fhir/cohort/modules/vcei-dm2.json','disease-module'),('rules','fhir/cohort/modules/rules/vcei-dm2.rules.json','disease-rules')]:
    b=pathlib.Path(f'packages/dm2-monitoring/cohort/{name}.json').read_bytes(); (src/path).write_bytes(b)
    m['files'].append({'path':path,'role':role,'sha256':hashlib.sha256(b).hexdigest(),'bytes':len(b)})
(src/'fhir/manifest.json').write_text(json.dumps(m,indent=2))
env={'PATH':os.environ['PATH'],'DATABASE_URL':DB,'AUTH_DISABLED':'true','REQUIRE_READONLY':'false','IMPORT_PASSWORD':'local-test-only','PORT':'3057','MARKET_DATA_DIR':str(TMP/'data'),'MARKETPLACE_DIR':str(src)}
def call(path,body=None):
    r=urllib.request.Request('http://127.0.0.1:3057'+path,data=None if body is None else json.dumps(body).encode(),headers={'content-type':'application/json','x-import-password':'local-test-only'})
    try: return json.load(urllib.request.urlopen(r))
    except urllib.error.HTTPError as e: return {'status':e.code,**json.loads(e.read() or b'{}')}
p=subprocess.Popen(['node','server.js'],cwd=COHORT,env=env,stdout=open(TMP/'app.log','a'),stderr=subprocess.STDOUT)
try:
    for _ in range(60):
        time.sleep(0.5)
        try: call('/api/analytics/catalog'); break
        except Exception: pass
    assert call('/api/market/sync',{}).get('success')
    r=call('/api/market/install',{'kind':'module','id':'vcei-dm2'}); assert r.get('success'), r
    res=[json.loads(l) for l in open('packages/dm2-monitoring/tests/patients.ndjson')]
    for x in [r for r in res if r['resourceType']=='Patient']:
        res.append({'resourceType':'Condition','subject':{'reference':'Patient/'+x['id']},'code':{'coding':[{'system':'http://snomed.info/sct','code':'44054006','display':'Type 2 diabetes mellitus'}]},'onsetDateTime':'2020-01-01'})
    for i,r in enumerate(res): r.setdefault('id',f'r{i}')
    r=call('/api/import-fhir',{'bundle':{'resourceType':'Bundle','type':'collection','entry':[{'resource':x} for x in res]},'batchId':'vcei_test','attested':True}); assert r.get('success'), r
    found=[a for a in call('/api/analytics/catalog?batchId=vcei_test')['analytics'] if 'vcei' in a['id']]
    assert len(found)==1, found
    for mode in ['v4','v2']:
        out=call('/api/analytics/catalog/run',{'id':found[0]['id'],'mode':mode,'batchId':'vcei_test'}); assert out.get('success'), out
        first=out['sections'][0]
        assert '"patients": 5' in json.dumps(first) or 5 in [c for row in first['rows'] for c in (row.values() if isinstance(row,dict) else row)], first
        print(found[0]['id'],mode,'ran; 5 patients')
    print('cohort app check OK')
finally: p.terminate()

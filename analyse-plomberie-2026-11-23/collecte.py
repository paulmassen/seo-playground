import base64, concurrent.futures, json, sqlite3, urllib.request, urllib.error, time
from pathlib import Path
P=Path(__file__).parent
con=sqlite3.connect('file:seo-playground.db.projects?mode=ro',uri=True)
v=dict(con.execute("select key,value from app_settings where key in ('dfs-login','dfs-pass')"))
a=base64.b64encode((v['dfs-login']+':'+v['dfs-pass']).encode()).decode()
def call(endpoint, payload):
 req=urllib.request.Request('https://api.dataforseo.com/v3/'+endpoint,data=json.dumps([payload],ensure_ascii=False).encode(),headers={'Authorization':'Basic '+a,'Content-Type':'application/json'})
 try:
  with urllib.request.urlopen(req,timeout=120) as r: d=json.load(r)
  t=(d.get('tasks') or [{}])[0]
  return {'api_status':d.get('status_code'),'status':t.get('status_code'),'message':t.get('status_message'),'cost':t.get('cost',0),'result':t.get('result')}
 except Exception as e: return {'error':str(e)}
kw={
'plomberie':['plombier montréal','plombier laval','plombier blainville','plombier longueuil','plombier rive nord','plombier urgence montréal','plombier urgence laval','plombier 24h montréal','plombier résidentiel montréal','réparation fuite eau montréal','réparation fuite eau laval','plombier chauffe eau montréal','installation chauffe eau laval','remplacement chauffe eau montréal','plombier toilette bouchée montréal','réparation robinet montréal','installation plomberie montréal','plombier terrebonne','plombier saint eustache','plombier repentigny'],
'drain':['débouchage de drain montréal','débouchage de drain laval','débouchage drain blainville','débouchage drain longueuil','débouchage drain terrebonne','débouchage égout montréal','débouchage égout laval','nettoyage drain montréal','nettoyage drain laval','inspection caméra drain montréal','inspection caméra drain laval','drain bouché montréal','drain bouché laval','drain français montréal','réparation drain français montréal','installation drain français laval','refoulement égout montréal','débouchage canalisation montréal','débouchage toilette montréal','débouchage évier montréal']}
(P/'mots-cles.json').write_text(json.dumps(kw,ensure_ascii=False,indent=2))
def job(x):
 group,k=x
 data=call('serp/google/organic/live/advanced',{'keyword':k,'location_code':1002604,'language_code':'fr','device':'desktop','depth':10})
 return {'groupe':group,'keyword':k,**data}
jobs=[(g,k) for g,ks in kw.items() for k in ks]
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
 results=list(pool.map(job,jobs))
(P/'serp-brut.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
print('SERP',len(results),'successful',sum(r.get('status')==20000 for r in results),'cost',round(sum(r.get('cost',0) or 0 for r in results),4))
for r in results:
 if r.get('status')!=20000: print('ERROR',r['keyword'],r.get('status'),r.get('message'),r.get('error'))

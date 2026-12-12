exec(open('analyse-plomberie-2026-11-23/collecte.py').read().split('kw={')[0])
p=P/'serp-brut.json'
rows=json.loads(p.read_text())
for r in rows:
 if r.get('status')!=20000:
  d=call('serp/google/organic/live/advanced',{'keyword':r['keyword'],'location_code':1002604,'language_code':'fr','device':'desktop','depth':10})
  print(r['keyword'],d.get('status'),d.get('message'),d.get('cost'))
  r.update(d)
p.write_text(json.dumps(rows,ensure_ascii=False,indent=2))

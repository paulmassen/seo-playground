exec(open('analyse-plomberie-2026-11-23/collecte.py').read().split('kw={')[0])
for device in ['mobile']:
 d=call('serp/google/organic/live/advanced',{'keyword':'plombier laval','location_code':1002604,'language_code':'fr','device':device,'depth':10})
 print(device,d.get('status'),d.get('cost'))
 if d.get('result'):
  for x in d['result'][0].get('items',[]):
   if x.get('type')=='organic':print(x.get('domain'),x.get('url','')[:80],x.get('breadcrumb'))

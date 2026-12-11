import json,collections,csv,urllib.parse,re
from pathlib import Path
P=Path(__file__).parent
rows=json.loads((P/'serp-brut.json').read_text())
counts=collections.defaultdict(lambda:{'keywords':set(),'groups':collections.Counter(),'positions':[],'urls':collections.Counter(),'appearances':[]})
with (P/'resultats-serp.csv').open('w',newline='') as f:
 w=csv.writer(f);w.writerow(['groupe','mot_cle','position_organique','domaine_extrait_fil_ariane','lien_google_intermediaire_non_fiable','titre'])
 for r in rows:
  for res in r.get('result') or []:
   for i in res.get('items') or []:
    if i.get('type')!='organic':continue
    u=i.get('url') or ''; breadcrumb=i.get('breadcrumb') or ''; match=re.match(r'https?://([^/\s›]+)',breadcrumb); d=(match.group(1) if match else '').lower().removeprefix('www.').removeprefix('mobile.').removeprefix('m.'); pos=i.get('rank_group')
    if not d:continue
    w.writerow([r['groupe'],r['keyword'],pos,d,u,i.get('title')])
    x=counts[d];x['keywords'].add(r['keyword']);x['groups'][r['groupe']]+=1;x['positions'].append(pos);x['urls'][u]+=1;x['appearances'].append([r['keyword'],pos,u])
rank=[]
for d,x in counts.items():
 rank.append({'domaine':d,'nb_requetes':len(x['keywords']),'groupes':dict(x['groups']),'meilleure_position':min(x['positions']),'position_moyenne':round(sum(x['positions'])/len(x['positions']),2),'urls':x['urls'].most_common(),'apparitions':x['appearances']})
rank.sort(key=lambda x:(-x['nb_requetes'],x['position_moyenne']))
(P/'domaines.json').write_text(json.dumps(rank,ensure_ascii=False,indent=2))
for x in rank[:30]:print(x['domaine'],x['nb_requetes'],x['groupes'],x['position_moyenne'],x['urls'][0])

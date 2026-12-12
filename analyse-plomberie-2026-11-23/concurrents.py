exec(open('analyse-plomberie-2026-11-23/collecte.py').read().split('kw={')[0])
from concurrent.futures import ThreadPoolExecutor
sites={
 'fixdrain.net':'https://fixdrain.net/',
 'lespro-drainex.ca':'https://www.lespro-drainex.ca/',
 'solutionplombierrivesud.com':'https://www.solutionplombierrivesud.com/',
 'plomberiedrainsmont-royal.ca':'https://www.plomberiedrainsmont-royal.ca/debouchage',
 'sos-plombiers.com':'https://sos-plombiers.com/plombier-montreal',
}
def job(x):
 d,u=x
 page=call('on_page/instant_pages',{'url':u,'load_resources':False,'enable_javascript':False})
 links=call('backlinks/backlinks/live',{'target':d,'limit':100,'mode':'as_is','backlinks_status_type':'live','include_subdomains':True,'exclude_internal_backlinks':True,'order_by':['first_seen,desc'],'filters':['first_seen','>','2026-08-25 00:00:00 +00:00']})
 return {'domaine':d,'url_demandee':u,'page':page,'backlinks_90j':links}
with ThreadPoolExecutor(max_workers=5) as pool:r=list(pool.map(job,sites.items()))
(P/'concurrents-brut.json').write_text(json.dumps(r,ensure_ascii=False,indent=2))
for x in r:print(x['domaine'],'page',x['page'].get('status'),x['page'].get('message'),'links',x['backlinks_90j'].get('status'),x['backlinks_90j'].get('message'),'cost',sum((x[y].get('cost') or 0) for y in ['page','backlinks_90j']))

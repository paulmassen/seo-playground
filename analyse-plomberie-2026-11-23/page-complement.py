exec(open('analyse-plomberie-2026-11-23/collecte.py').read().split('kw={')[0])
u='https://www.plomberiedrainsmont-royal.ca/'
r=call('on_page/instant_pages',{'url':u,'load_resources':False,'enable_javascript':False})
(P/'page-complement.json').write_text(json.dumps(r,ensure_ascii=False,indent=2))
print(r.get('status'),r.get('cost'))
for p in ((r.get('result') or [{}])[0].get('items') or []):
 m=p.get('meta') or {}; print(p.get('status_code'),p.get('url'),m.get('title'),m.get('htags'),(m.get('content') or {}).get('plain_text_word_count'))

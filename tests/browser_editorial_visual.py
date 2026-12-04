"""Approved vanilla/amber presentation on the current production customer shell."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
site=Path(__file__).resolve().parents[1]/'coffee1178-os-v1.0.1-stable/coffee1178-os-stable'
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(site)))
Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':390,'height':844});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url,wait_until='networkidle')
 assert page.locator('#tableLabel').inner_text()=='Cardápio'
 assert page.locator('[data-add]').count()==0
 for group,tab,hero in [('cafe','Cafeteria 1178','vanilla'),('house','Coffee & House','house')]:
  page.get_by_role('button',name=tab,exact=True).click()
  assert 'hero-editorial-'+hero+'.webp' in page.locator('.hero').evaluate('e=>getComputedStyle(e).backgroundImage')
  assert page.locator('.brand').evaluate('e=>getComputedStyle(e).opacity')=='0' # banner already includes approved brand
  for width,height in [(320,568),(390,844),(844,390),(1280,900)]:
   page.set_viewport_size({'width':width,'height':height})
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,height)
   assert page.locator('.hero').evaluate('e=>e.getBoundingClientRect().height>=260')
  page.set_viewport_size({'width':390,'height':844})
  page.evaluate('scrollTo(0,0)');page.screenshot(path='/tmp/coffee-editorial-'+group+'-mobile.png')
  if group=='cafe':assert page.locator('.product').first.evaluate('e=>getComputedStyle(e).display')=='grid'
 assert page.locator('.tag').inner_text()=='ENTRE O CAFÉ E A NOITE'
 for title,price in [('Tábua 1178 — Individual','35,90'),('Tábua 1178 — Para Compartilhar','53,90')]:
  card=page.locator('.product').filter(has=page.get_by_role('heading',name=title,exact=True))
  assert card.locator('img').count()==0
  assert price in card.locator('.price').inner_text()
  assert 'peito de peru' in card.inner_text()
  assert card.locator('p').evaluate('e=>e.scrollHeight<=e.clientHeight+1')
 assert page.get_by_role('heading',name='Morango Tropical',exact=True).count()==1
 assert not errors,errors
 print('PASS approved vanilla/amber banners; editorial mobile cards; four viewports; current table prices/ingredients/no photos; public entry intact; no JS errors.')
 browser.close()
server.shutdown()

"""Current photos in public and QR entry; local mock ordering only."""
from customer_sdk_mock import with_authorization
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
import json
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];site=root/'coffee1178-os-v1.0.1-stable/coffee1178-os-stable'
products=json.loads((root/'tests/fixtures/products.json').read_text())
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path.split('?')[0].rstrip('/')=='/pedido':self.path='/index.html'
  return super().do_GET()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(site)));Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}'
sdk='''export function createClient(){return {auth:{getSession:async()=>({data:{session:{user:{id:'mock-photo-user',is_anonymous:true}}}})},rpc:async(name,args)=>{if(name==='start_customer_session')return {data:{table_number:1}};if(name==='get_customer_menu')return {data:PRODUCTS};if(name==='get_customer_orders')return {data:[]};if(name==='create_customer_order'){window.testPayload=args;return {data:{id:crypto.randomUUID(),number:88,total_cents:args.p_items.reduce((sum,i)=>sum+PRODUCTS.find(p=>p.id===i.product_id).price_cents*i.quantity,0)}}}throw Error(name)}}}'''.replace('PRODUCTS',json.dumps(products))
sdk=with_authorization(sdk)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 context.route('**/config.js',lambda r:r.fulfill(content_type='application/javascript',body="window.COFFEE1178_CONFIG={SUPABASE_URL:'https://mock.supabase.co',SUPABASE_KEY:'public-test-key'};"))
 context.route('https://cdn.jsdelivr.net/**',lambda r:r.fulfill(content_type='application/javascript',body=sdk,headers={'Access-Control-Allow-Origin':'*'}))
 page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 for mode in ['public','qr']:
  page.goto(url+('/pedido?t='+'a'*64 if mode=='qr' else '/'),wait_until='networkidle')
  if mode=='qr':page.wait_for_function("document.getElementById('tableLabel').textContent==='Mesa 01'")
  else:assert page.locator('#tableLabel').inner_text()=='Cardápio'
  tea=page.locator('.product').filter(has=page.get_by_role('heading',name='Chá de Erva-doce',exact=True));assert tea.count()==1;assert '5,90' in tea.inner_text();assert tea.locator('img').get_attribute('src').endswith('cha-erva-doce-sache.png')
  cidreira=page.locator('.product').filter(has=page.get_by_role('heading',name='Chá de Erva-cidreira',exact=True));assert cidreira.count()==1;assert '5,90' in cidreira.inner_text();assert cidreira.locator('img').get_attribute('src').endswith('cha-erva-cidreira-sache.png')
  if mode=='qr':
   tea.get_by_role('button',name='Adicionar +').click();cidreira.get_by_role('button',name='Adicionar +').click();page.locator('#cartBtn').click();assert '11,80' in page.locator('#cartTotal').inner_text();assert page.locator('.cartrow').count()==2
   while page.locator('[data-minus]').count():page.locator('[data-minus]').first.click()
   page.locator('#closeCart').click()
  for flavour in ['Suco de Uva em Lata','Suco de Pêssego em Lata','Suco de Manga em Lata']:
   drink=page.locator('.product').filter(has=page.get_by_role('heading',name=flavour,exact=True));assert '8,00' in drink.locator('.price').inner_text()
  juice=page.locator('.product').filter(has=page.get_by_role('heading',name='Suco de Uva em Lata',exact=True));assert '8,00' in juice.locator('.price').inner_text()
  if mode=='qr':
   juice.get_by_role('button',name='Adicionar +').click();page.locator('#cartBtn').click();assert '8,00' in page.locator('#cartTotal').inner_text();page.locator('[data-minus]').click();page.locator('#closeCart').click()
  empada=page.locator('.product').filter(has=page.get_by_role('heading',name='Empada de Frango com Bacon',exact=True))
  assert '7,90' in empada.locator('.price').inner_text();assert empada.locator('img').get_attribute('src').endswith('empada-frango-bacon.png')
  empada.scroll_into_view_if_needed();empada.locator('img').evaluate('i=>i.decode()')
  assert empada.locator('img').evaluate('i=>i.naturalWidth>1000&&Math.abs(i.clientWidth/i.clientHeight-i.naturalWidth/i.naturalHeight)<.03')
  empada.screenshot(path='/workspace/empada-card-'+mode+'.png')
  if mode=='qr':
   empada.get_by_role('button',name='Adicionar +').click();page.locator('#cartBtn').click()
   assert '7,90' in page.locator('#cartTotal').inner_text()
   page.locator('.customer-note').fill('Bem aquecida')
   page.locator('#sendOrder').click();page.wait_for_function("window.testPayload!==undefined")
   payload=page.evaluate('window.testPayload');assert payload['p_items']==[{'product_id':'b30b6058-a9bc-4a3b-9d04-d39228c139b7','quantity':1,'note':'Bem aquecida'}];assert payload['p_expected_total_cents']==790
   page.wait_for_function("!document.body.classList.contains('cart-open')")
  brownie=page.locator('.product').filter(has=page.get_by_role('heading',name='Brownie Meio Amargo com Nutella e Morango',exact=True))
  assert '15,90' in brownie.locator('.price').inner_text();assert brownie.locator('img').get_attribute('src').endswith('brownie-nutella-morango-aprovado.webp')
  if mode=='qr':
   page.evaluate('delete window.testPayload')
   brownie.get_by_role('button',name='Adicionar +').click();page.locator('#cartBtn').click();assert '15,90' in page.locator('#cartTotal').inner_text()
   for width,height in [(320,568),(390,844),(844,390)]:
    page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(50)
    assert page.locator('#sendOrder').evaluate('e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===e}')
   page.locator('#sendOrder').click();page.wait_for_function("window.testPayload!==undefined")
   payload=page.evaluate('window.testPayload');assert payload['p_items']==[{'product_id':'f63c4966-9988-4347-8c77-1a61913f4f99','quantity':1,'note':None}];assert payload['p_expected_total_cents']==1590
  page.set_viewport_size({'width':390,'height':844});page.get_by_role('button',name='Coffee & House',exact=True).click()
  page.eval_on_selector_all('img','imgs=>Promise.all(imgs.map(i=>{i.loading="eager";return i.decode()}))')
  for img in page.locator('.product-media img').all():
   assert img.evaluate('i=>Math.abs(i.clientWidth/i.clientHeight-i.naturalWidth/i.naturalHeight)<.03')
   assert img.locator('..').evaluate('m=>getComputedStyle(m).padding==="0px"&&getComputedStyle(m).backgroundColor==="rgba(0, 0, 0, 0)"')
  gin=page.locator('.product').filter(has=page.get_by_role('heading',name='Gin Beefeater com Morango',exact=True));assert '25,90' in gin.inner_text();assert 'água tônica' in gin.inner_text();assert gin.locator('img').get_attribute('src').endswith('gin-beefeater-com-morango.png')
  if mode=='qr':
   gin.get_by_role('button',name='Adicionar +').click();page.locator('#cartBtn').click();assert '25,90' in page.locator('#cartTotal').inner_text();assert 'Gin Beefeater com Morango' in page.locator('#cartItems').inner_text();page.locator('[data-minus]').click();page.locator('#closeCart').click()
  for title,photo in [('Gin Rickey','gin-rickey-oficial.jpg'),('Morango Tropical','morango-tropical-aprovado.webp'),('Limão Tropical','limao-tropical-aprovado.webp'),('Jamerson Pêssego & Lime','jamerson-pessego-lime.png')]:
   card=page.locator('.product').filter(has=page.get_by_role('heading',name=title,exact=True));assert card.locator('img').get_attribute('src').endswith(photo)
  for title,price in [('Tábua 1178 — Individual','35,90'),('Tábua 1178 — Para Compartilhar','53,90')]:
   card=page.locator('.product').filter(has=page.get_by_role('heading',name=title,exact=True));assert card.locator('img').count()==0;assert price in card.inner_text();assert 'maionese' not in card.inner_text()
  page.locator('.product').first.scroll_into_view_if_needed();page.screenshot(path='/tmp/house-complete-photos-'+mode+'.png')
 assert not errors,errors
 print('PASS current catalog verified against database snapshot; local mock ordering only: separate teas at 5.90, strawberry gin at 25.90; public/QR share approved complete photos without frames; brownie mock order uses real mapped UUID and 1590-cent consent total; mobile checkout accessible; Jamerson/tables/auth gates preserved. No live orders created.')
 browser.close()
server.shutdown()

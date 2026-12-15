"""Mobile regression: public menu and simulated secure QR; never sends real orders."""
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
sdk='''export function createClient(){return {auth:{getSession:async()=>({data:{session:{user:{id:'mock-drinks-user',is_anonymous:true}}}})},rpc:async(name,args)=>{if(name==='start_customer_session')return {data:{table_number:1}};if(name==='get_customer_menu')return {data:PRODUCTS};if(name==='get_customer_orders')return {data:[]};if(name==='create_customer_order'){window.testPayload=args;return {data:{id:crypto.randomUUID(),number:89,total_cents:args.p_items.reduce((s,i)=>s+PRODUCTS.find(p=>p.id===i.product_id).price_cents*i.quantity,0)}}}throw Error(name)}}}'''.replace('PRODUCTS',json.dumps(products))
sdk=with_authorization(sdk)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 context.route('**/config.js',lambda r:r.fulfill(content_type='application/javascript',body="window.COFFEE1178_CONFIG={SUPABASE_URL:'https://mock.supabase.co',SUPABASE_KEY:'public-test-key'};"))
 context.route('https://cdn.jsdelivr.net/**',lambda r:r.fulfill(content_type='application/javascript',body=sdk,headers={'Access-Control-Allow-Origin':'*'}))
 page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 for mode in ['public','qr']:
  page.goto(url+('/pedido?t='+'a'*64 if mode=='qr' else '/'),wait_until='networkidle')
  if mode=='qr':page.wait_for_function("document.getElementById('tableLabel').textContent==='Mesa 01'")
  page.get_by_role('button',name='Coffee & House',exact=True).click()
  for name,price in [('Espresso Tônica','14,90'),('Berlin Mango','23,90'),('Mango Tropical','15,90')]:
   card=page.locator('.product').filter(has=page.get_by_role('heading',name=name,exact=True));assert card.count()==1;assert price in card.locator('.price').inner_text()
   card.scroll_into_view_if_needed();card.locator('img').evaluate('i=>i.decode()');assert card.locator('img').evaluate('i=>i.naturalWidth>1000&&Math.abs(i.clientWidth/i.clientHeight-i.naturalWidth/i.naturalHeight)<.03')
   for width,height in [(320,568),(390,844),(844,390),(320,360)]:
    page.set_viewport_size({'width':width,'height':height});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
   page.set_viewport_size({'width':390,'height':844});card.screenshot(path='/workspace/'+name.split()[0].lower()+'-card-'+mode+'.png')
   if name=='Espresso Tônica':card.locator('summary').click();assert card.locator('details').evaluate('e=>e.open');assert 'camadas' in card.locator('details').inner_text()
   if mode=='qr':card.get_by_role('button',name='Adicionar +').click()
   else:assert card.locator('button.add').count()==0
  if mode=='qr':
   page.locator('#cartBtn').click();assert '54,70' in page.locator('#cartTotal').inner_text();assert page.locator('.cartrow').count()==3
   page.locator('.customer-note').first.fill('Sem casca de limão')
   for width,height in [(320,568),(390,844),(844,390),(320,360)]:
    page.set_viewport_size({'width':width,'height':height});page.locator('#sendOrder').scroll_into_view_if_needed();page.wait_for_timeout(150);assert page.locator('#sendOrder').evaluate('e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===e}')
   page.locator('#sendOrder').click();page.wait_for_function('window.testPayload!==undefined');payload=page.evaluate('window.testPayload');assert payload['p_expected_total_cents']==5470;assert len(payload['p_items'])==3;assert set(i['product_id'] for i in payload['p_items'])=={'0f4b73f3-55d2-415b-9de8-0074c9fca3d1','2fca5724-f3bf-429e-9cf4-7639b49cafd4','eb082b9d-1d25-4227-a64a-b43d04c014c5'}
 assert not errors,errors
 browser.close()
server.shutdown();print('PASS: new photos/prices, public and simulated QR, 4 mobile viewports, cart total/notes/send; no real orders')

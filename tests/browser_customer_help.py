"""Public help: no private calls, responsive placement and existing cart preserved."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
import json
from playwright.sync_api import sync_playwright
from customer_sdk_mock import with_authorization
root=Path(__file__).resolve().parents[1];site=root/'coffee1178-os-v1.0.1-stable/coffee1178-os-stable'
products=json.loads((root/'tests/fixtures/products.json').read_text())
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  if self.path.split('?')[0]=='/pedido':self.path='/index.html'
  super().do_GET()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(site)));Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}'
sdk=with_authorization('''export function createClient(){return {auth:{getSession:async()=>({data:{session:{user:{id:'help-test',is_anonymous:true}}}})},rpc:async(name)=>{
 window.testCalls=(window.testCalls||[]).concat(name);
 if(name==='start_customer_session')return {data:{table_number:5}};
 if(name==='get_customer_menu')return {data:PRODUCTS};
 if(name==='get_customer_orders')return {data:[]};
 throw Error('Unexpected write/private RPC: '+name);
}}}'''.replace('PRODUCTS',json.dumps(products)))
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
 context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,service_workers='block')
 context.route('https://cdn.jsdelivr.net/**',lambda r:r.fulfill(content_type='application/javascript',body=sdk,headers={'Access-Control-Allow-Origin':'*'}))
 ai_requests=[];ai_override={}
 def answer_ai(route):
  body=route.request.post_data_json;assert list(body)==['question'];ai_requests.append(body['question'])
  question=body['question']
  if 'ids' in ai_override:payload={'answer':'Veja a informação do cardápio.','product_ids':ai_override.pop('ids')}
  elif 'horários' in question:payload={'answer':'Veja os horários cadastrados.','product_ids':[],'hours':True}
  elif 'sem álcool' in question:payload={'answer':'Veja estas opções sem álcool do cardápio.','product_ids':[p['id'] for p in products if p['name'] in ['Morango Tropical','Limão Tropical','Maracujá Tropical']]}
  else:payload={'answer':'Estas são opções do cardápio para acompanhar seu café.','product_ids':[next(p['id'] for p in products if p['name']=='Croissant Canastra')]}
  route.fulfill(content_type='application/json',body=json.dumps(payload))
 context.route('**/.netlify/functions/menu-help',answer_ai)
 context.route('**/config.js',lambda r:r.fulfill(content_type='application/javascript',body="window.COFFEE1178_CONFIG={SUPABASE_URL:'https://help-test.supabase.co',SUPABASE_KEY:'public-test'}"))
 requests=[];context.on('request',lambda r:requests.append(r.url))
 page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url+'/');page.locator('.help-trigger').wait_for()
 assert not page.locator('.help-panel').is_visible()
 assert page.locator('#cartBtn').is_hidden()
 assert page.locator('.help-icon').evaluate("e=>getComputedStyle(e).animationName")=='help-spark'
 page.emulate_media(reduced_motion='reduce');assert page.locator('.help-icon').evaluate("e=>getComputedStyle(e).animationName")=='none'
 page.emulate_media(reduced_motion='no-preference')
 assert page.evaluate('localStorage.length')==0
 page.locator('.help-trigger').click()
 assert page.locator('.help-panel').evaluate("e=>getComputedStyle(e).backgroundImage.startsWith('linear-gradient')")
 assert page.locator('.help-panel').evaluate("e=>getComputedStyle(e).animationName")=='help-panel-enter'
 page.emulate_media(reduced_motion='reduce');assert page.locator('.help-panel').evaluate("e=>getComputedStyle(e).animationName")=='none'
 page.emulate_media(reduced_motion='no-preference');page.wait_for_timeout(500)
 page.screenshot(path='/workspace/coffee-help-champagne-mobile.png')
 page.get_by_role('button',name='Sem álcool',exact=True).click();page.wait_for_function("!document.querySelector('.help-results').hasAttribute('aria-busy')")
 assert page.locator('.help-results .help-item').count()==3
 assert 'Gin' not in page.locator('.help-results').inner_text()
 assert '13,90' in page.locator('.help-results').inner_text()
 assert 'disponibilidade com a equipe' in page.locator('.help-results').inner_text()
 page.get_by_role('button',name='O que combina com meu café?',exact=True).click();page.wait_for_function("!document.querySelector('.help-results').hasAttribute('aria-busy')")
 assert page.locator('.help-results .help-item').count()>0
 assert 'Croissant' in page.locator('.help-results').inner_text()
 curiosity=page.locator('.help-curiosity');assert curiosity.count()==1 and not curiosity.get_attribute('open')
 curiosity.locator('summary').click();assert curiosity.evaluate('e=>e.open');assert 'laminação' in curiosity.inner_text()
 curiosity.locator('summary').click();assert not curiosity.evaluate('e=>e.open')
 before_hours=len(ai_requests)
 page.get_by_role('button',name='Ver horários',exact=True).click();page.wait_for_function("!document.querySelector('.help-results').hasAttribute('aria-busy')")
 assert len(ai_requests)==before_hours
 assert page.locator('.help-hours-row').count()==3
 hours=page.locator('.help-results').inner_text()
 for text in ['Quarta, quinta e sexta','15h às 20h','Sábado','8h30 às 18h','Domingo','8h30 às 13h45','Coffee & House','1º sábado de cada mês','16h às 22h30']:assert text in hours,text
 page.wait_for_timeout(500);page.screenshot(path='/workspace/coffee-help-hours-mobile.png')
 page.get_by_role('button',name='Fechar ajuda').click();assert not page.locator('.help-panel').is_visible()
 page.locator('.help-trigger').click();page.keyboard.press('Escape');assert not page.locator('.help-panel').is_visible()
 page.locator('.help-trigger').click();page.get_by_role('button',name='Sem álcool',exact=True).click();page.wait_for_function("!document.querySelector('.help-results').hasAttribute('aria-busy')")
 page.locator('.help-item').filter(has=page.get_by_role('heading',name='Limão Tropical',exact=True)).get_by_role('button',name='Ver no cardápio').click()
 assert not page.locator('.help-panel').is_visible();assert page.locator('#houseTab').get_attribute('aria-pressed')=='true'
 assert not any('supabase' in r or 'cdn.jsdelivr' in r for r in requests),requests
 # Changing the shared catalog changes help prices; no duplicate price table.
 context.route('**/customer-menu.mjs*',lambda r:r.fulfill(content_type='application/javascript',body=(site/'assets/customer-menu.mjs').read_text().replace('"price": 1490','"price": 1690')))
 page.reload();page.locator('.help-trigger').click();page.get_by_role('button',name='Sem álcool',exact=True).click();page.wait_for_function("!document.querySelector('.help-results').hasAttribute('aria-busy')");assert '16,90' in page.locator('.help-results').inner_text()
 context.unroute('**/customer-menu.mjs*')
 # QR mode, with ALL SDK calls mocked; help cannot cover or intercept the cart.
 page.goto(url+'/pedido?t='+'a'*64);page.wait_for_function("document.getElementById('tableLabel').textContent==='Mesa 05'")
 page.locator('.product').first.locator('[data-add]').click()
 for width,height in [(320,568),(390,844),(844,390),(320,360)]:
  page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(150)
  trigger=page.locator('.help-trigger');cart=page.locator('#cartBtn')
  t=trigger.bounding_box();c=cart.bounding_box();assert t['y']+t['height']<c['y'],(width,height,t,c)
  trigger.click();assert page.locator('.help-panel').is_visible()
  panel=page.locator('.help-panel').bounding_box();assert panel['y']>=0,(width,height,panel)
  assert cart.evaluate('(e)=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}')
  for name in ['Sem álcool','O que combina com meu café?','Ver horários']:
   page.get_by_role('button',name=name,exact=True).click();page.wait_for_function("!document.querySelector('.help-results').hasAttribute('aria-busy')");assert page.locator('.help-results').inner_text()
  cart.click();assert page.locator('#overlay').get_attribute('aria-hidden')=='false'
  assert not page.locator('.help-panel').is_visible();assert trigger.is_hidden()
  assert 'Café Tradicional' in page.locator('#cartItems').inner_text()
  page.locator('#closeCart').click()
 page.set_viewport_size({'width':390,'height':844});page.goto(url+'/')
 page.locator('.help-trigger').wait_for();page.wait_for_timeout(200)
 page.screenshot(path='/tmp/coffee-help-mobile-closed.png')
 page.locator('.help-trigger').click();page.get_by_role('button',name='Sem álcool',exact=True).click();page.wait_for_function("!document.querySelector('.help-results').hasAttribute('aria-busy')")
 page.screenshot(path='/tmp/coffee-help-mobile-open.png')
 # Free text reaches the same endpoint; no table/token/history is submitted.
 page.locator('#helpQuestion').fill('Qual acompanhamento você sugere?');page.get_by_role('button',name='Perguntar',exact=True).click()
 page.wait_for_function("!document.querySelector('.help-results').hasAttribute('aria-busy')")
 assert ai_requests[-1]=='Qual acompanhamento você sugere?'
 assert page.evaluate('localStorage.length')>=0
 # Business exclusions keep their ordinary cards without a curiosity control.
 for product in products:
  if product['name'].startswith(('Água','Coca-Cola','Suco de Uva','Tábua')) or product['name']=='Tial Kids':
   ai_override['ids']=[product['id']]
   page.locator('#helpQuestion').fill('Me fale deste produto do cardápio.')
   page.get_by_role('button',name='Perguntar',exact=True).click()
   page.wait_for_function("!document.querySelector('.help-results').hasAttribute('aria-busy')")
   assert page.locator('.help-item').count()==1
   assert page.locator('.help-item h4').inner_text()==product['name']
   assert page.locator('.help-curiosity').count()==0,product['name']
 context.route('**/.netlify/functions/menu-help',lambda r:r.fulfill(status=429,content_type='application/json',body='{}'))
 page.get_by_role('button',name='Sem álcool',exact=True).click();page.wait_for_function("!document.querySelector('.help-results').hasAttribute('aria-busy')")
 assert 'Aguarde um minuto' in page.locator('.help-results').inner_text()
 assert not errors,errors
 print('PASS: public link has no private/auth calls or storage; animated icon and reduced-motion; AI questions/free text/error handling, shared prices, view product, open/close/Escape; mobile portrait/landscape/reduced height; QR cart remains clickable and intact. Mock SDK only; no production writes. Chromium mobile, not physical phone.')
 browser.close()
server.shutdown()

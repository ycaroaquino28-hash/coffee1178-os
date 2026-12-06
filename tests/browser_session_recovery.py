"""Real pinned Supabase SDK, mocked HTTP auth/RPCs. Never uses production credentials/data writes."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from urllib.parse import urlsplit
import os,json,base64,time
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];site=root/'coffee1178-os-v1.0.1-stable/coffee1178-os-stable'
products=json.loads((root/'tests/fixtures/products.json').read_text())
uid='ef8ce54f-e283-4346-b7cb-aa0a147353ca'
state={'refreshes':0,'deny':False,'deny_write':False,'closed':False,'menu_denied':False,'order_denied':False,'calls':[],'orders':{},'writes':[]}
def token(n):
 encode=lambda x:base64.urlsafe_b64encode(json.dumps(x).encode()).decode().rstrip('=')
 return encode({'alg':'HS256','typ':'JWT'})+'.'+encode({'sub':uid,'aud':'authenticated','role':'authenticated','is_anonymous':True,'exp':int(time.time())+3600,'iat':int(time.time()),'session_id':'ef8ce54f-e283-4346-b7cb-aa0a147353cb','test_revision':n})+'.testsignature'
def session():
 return {'access_token':token(state['refreshes']),'refresh_token':'local-refresh-only','expires_in':3600,'expires_at':int(time.time())+3600,'token_type':'bearer','user':{'id':uid,'aud':'authenticated','role':'authenticated','is_anonymous':True,'app_metadata':{},'user_metadata':{}}}
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path.split('?')[0]=='/pedido':self.path='/index.html'
  return super().do_GET()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(site)));Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}'
def handle(route):
 req=route.request;path=urlsplit(req.url).path
 def reply(body,status=200):route.fulfill(status=status,content_type='application/json',body=json.dumps(body),headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'})
 if req.method=='OPTIONS':return reply({})
 if path=='/auth/v1/signup':
  state['signups']=state.get('signups',0)+1
  if state.pop('release_stale',False):state['closed']=False;state['start_error']=None
  return reply(session())
 if path=='/auth/v1/logout':return reply({})
 if path=='/auth/v1/token':state['refreshes']+=1;return reply(session())
 if path=='/auth/v1/user':return reply(session()['user'])
 if not path.startswith('/rest/v1/rpc/'):raise AssertionError(path)
 name=path.rsplit('/',1)[1];args=req.post_data_json or {};bearer=req.headers.get('authorization','');assert bearer.startswith('Bearer eyJ'),(name,bearer[:12])
 state['calls'].append((name,args,bearer))
 if state['deny']:return reply({'code':'42501','message':'permission denied for function '+name},401)
 if name=='start_customer_session':
  if state.get('start_error') and args.get('p_token'):return reply({'code':'P0001','message':state['start_error']},400)
  if state.get('rescan_once'):
   state['rescan_once']=False;state['closed']=False
   return reply({'code':'P0001','message':'CUSTOMER_SESSION_INVALID'},400)
  if state['closed']:return reply({'code':'P0001','message':'CUSTOMER_SESSION_INVALID'},400)
  return reply({'table_number':state.get('table_number',1),'table_name':'Mesa'})
 if name=='get_customer_menu':
  if not state['menu_denied']:
   state['menu_denied']=True;return reply({'code':'42501','message':'permission denied for function get_customer_menu'},401)
  return reply(products)
 if name=='get_customer_orders':
  if state.get('history_error'):return reply({'code':'P0001','message':'HISTORY_TEMPORARILY_UNAVAILABLE'},503)
  if state.get('history_malformed'):return reply(None)
  return reply([] if state.get('empty_history') else list(state['orders'].values()))
 if name=='create_customer_order':
  state['writes'].append(args)
  if state['deny_write']:return reply({'code':'42501','message':'permission denied for function create_customer_order'},401)
  if not state['order_denied']:
   state['order_denied']=True;return reply({'code':'42501','message':'permission denied for function create_customer_order'},401)
  key=args['p_request_key']
  if key not in state['orders']:
   total=sum(next(p['price_cents'] for p in products if p['id']==i['product_id'])*i['quantity'] for i in args['p_items'])
   state['orders'][key]={'id':key,'number':len(state['orders'])+1,'status':'sent','total_cents':total,'items':[]}
  return reply(state['orders'][key])
 raise AssertionError(name)
with sync_playwright() as p:
 proxy=os.environ.get('HTTPS_PROXY') or os.environ.get('HTTP_PROXY')
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'],proxy={'server':proxy,'bypass':'127.0.0.1,localhost'} if proxy else None)
 context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1')
 context.route('**/config.js',lambda r:r.fulfill(content_type='application/javascript',body="window.COFFEE1178_CONFIG={SUPABASE_URL:'https://session-unit-test.supabase.co',SUPABASE_KEY:'public-local-test-key'};"))
 context.route('https://session-unit-test.supabase.co/**',handle)
 page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url+'/pedido?t='+'a'*64,timeout=60000)
 page.wait_for_function("document.getElementById('tableLabel').textContent==='Mesa 01'",timeout=60000)
 assert state['menu_denied'] and state['refreshes']>=1
 product=page.locator('.product').filter(has=page.get_by_role('heading',name='Croissant Canastra',exact=True))
 product.get_by_role('button',name='Adicionar +').click();page.locator('#cartBtn').click();page.locator('#sendOrder').click()
 page.wait_for_function("document.getElementById('sendMessage').textContent.includes('enviado com sucesso')")
 assert len(state['orders'])==1 and len(state['writes'])==2
 assert state['writes'][0]==state['writes'][1]
 # Persistent denial during preflight: preserve cart, stop misleading network warning,
 # expose same-session recovery INSIDE the open mobile cart.
 state['deny_write']=True
 product.get_by_role('button',name='Adicionar +').click();page.locator('#cartBtn').click();page.locator('#sendOrder').click()
 page.locator('#cartRecovery').wait_for(state='visible')
 assert 'revalidada' in page.locator('#sendMessage').inner_text()
 assert 'Croissant Canastra' in page.locator('#cartItems').inner_text()
 assert len(state['orders'])==1
 assert page.locator('#cartRecovery').evaluate('e=>{const r=e.getBoundingClientRect();return document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===e}')
 pending_before=page.evaluate("JSON.parse(localStorage.getItem('coffee1178.customer.pending.'+"+json.dumps(uid)+"))");assert pending_before
 state['deny_write']=False;page.locator('#cartRecovery').click();page.wait_for_function("document.getElementById('cartRecovery').hidden===true")
 assert 'Croissant Canastra' in page.locator('#cartItems').inner_text()
 assert page.locator('#sendOrder').is_enabled();page.locator('#sendOrder').click()
 page.wait_for_function("document.getElementById('sendMessage').textContent.includes('enviado com sucesso')")
 assert len(state['orders'])==2
 assert state['writes'][-1]['p_request_key']==pending_before['key']
 assert state['writes'][-2]['p_request_key']==pending_before['key']
 # A reload must also retain an uncertain request before table/session validation.
 state['deny_write']=True
 product.get_by_role('button',name='Adicionar +').click();page.locator('#cartBtn').click();page.locator('#sendOrder').click();page.locator('#cartRecovery').wait_for(state='visible')
 pending_before_reload=page.evaluate("JSON.parse(localStorage.getItem('coffee1178.customer.pending.'+"+json.dumps(uid)+"))");assert pending_before_reload
 state['closed']=True;page.reload()
 page.wait_for_function("document.getElementById('customerMessage').textContent.includes('envio aguardando confirmação')")
 assert not page.locator('#newVisit').is_visible()
 assert page.evaluate("JSON.parse(localStorage.getItem('coffee1178.customer.pending.'+"+json.dumps(uid)+"))")['key']==pending_before_reload['key']
 assert len(state['orders'])==2
 # A rescanned QR must NOT abandon an uncertain submission.
 signups=state['signups'];page.goto(url+'/pedido?t='+'a'*64)
 page.wait_for_function("document.getElementById('customerMessage').textContent.includes('envio aguardando confirmação')")
 assert state['signups']==signups
 # A closed visit WITHOUT pending submission can restart on an actual rescan.
 page.evaluate("localStorage.removeItem('coffee1178.customer.pending.'+"+json.dumps(uid)+")")
 state['rescan_once']=True
 page.goto(url+'/pedido?t='+'a'*64)
 page.wait_for_function("document.getElementById('tableLabel').textContent==='Mesa 01'",timeout=60000)
 assert state['signups']==signups+1
 assert page.locator('.product button').first.is_enabled()
 assert len(state['orders'])==2 # No automatic order submission.
 # Reloading without a QR cannot restart an ended session.
 state['closed']=True;signups=state['signups'];page.reload()
 page.wait_for_function("document.getElementById('customerMessage').textContent.includes('sessão expirou')")
 assert state['signups']==signups
 state['closed']=False
 for blocked in ['CUSTOMER_QR_INVALID','CUSTOMER_TABLE_LOCKED','CUSTOMER_TABLE_UNAVAILABLE']:
  state['start_error']=blocked
  page.goto(url+'/pedido?t='+'a'*64)
  page.wait_for_timeout(700)
  assert state['calls'][-1][0] in ['start_customer_session','get_customer_orders']
  assert state['signups']==signups
  assert not page.locator('.product button').first.is_enabled()
 state.pop('start_error')
 # Different-table binding from a CLOSED visit: probe the old visit without
 # the new QR, then start a fresh anonymous visit on the server-validated QR.
 state.update(start_error='CUSTOMER_TABLE_LOCKED',closed=True,release_stale=True,table_number=3)
 signups=state['signups'];writes=len(state['writes']);before=len(state['calls'])
 page.goto(url+'/pedido?t='+'b'*64)
 page.wait_for_function("document.getElementById('tableLabel').textContent==='Mesa 03'",timeout=60000)
 assert state['signups']==signups+1
 starts=[c[1]['p_token'] for c in state['calls'][before:] if c[0]=='start_customer_session']
 assert starts[:3]==['b'*64,None,'b'*64],starts
 assert page.locator('.product button').first.is_enabled()
 assert len(state['writes'])==writes
 # Same shared reentry logic for all seven QR tables (mocked server validation).
 for number in range(1,8):
  state.update(start_error='CUSTOMER_TABLE_LOCKED',closed=True,release_stale=True,table_number=number)
  signups=state['signups']
  page.goto(url+'/pedido?t='+format(number,'064x'))
  page.wait_for_function("n=>document.getElementById('tableLabel').textContent==='Mesa '+String(n).padStart(2,'0')",arg=number)
  assert state['signups']==signups+1
  assert page.locator('.product button').first.is_enabled()
 assert len(state['writes'])==writes
 # A pending submission also blocks leaving an ACTIVE empty visit.
 page.evaluate("p=>localStorage.setItem('coffee1178.customer.pending.'+p.uid,JSON.stringify(p.pending))",{'uid':uid,'pending':pending_before_reload})
 page.goto('about:blank') # Stop polling in the previous document before counting recovery calls.
 state.update(start_error='CUSTOMER_TABLE_LOCKED',closed=False,empty_history=True)
 signups=state['signups'];before=len(state['calls'])
 page.goto(url+'/pedido?t='+'c'*64)
 page.wait_for_timeout(900)
 assert state['signups']==signups
 assert not any(c[0]=='get_customer_orders' for c in state['calls'][before:])
 assert page.evaluate("JSON.parse(localStorage.getItem('coffee1178.customer.pending.'+"+json.dumps(uid)+"))")['key']==pending_before_reload['key']
 page.evaluate("localStorage.removeItem('coffee1178.customer.pending.'+"+json.dumps(uid)+")")
 # Failed/malformed history is NOT evidence of an empty visit.
 for failure in ['history_error','history_malformed']:
  state.update(start_error='CUSTOMER_TABLE_LOCKED',closed=False,empty_history=True)
  state[failure]=True;signups=state['signups']
  page.goto(url+'/pedido?t='+'c'*64)
  page.wait_for_timeout(900)
  assert state['signups']==signups
  assert not page.locator('.product button').first.is_enabled()
  state.pop(failure)
 # An active visit that only viewed a menu must not trap the next QR scan.
 # Start a distinct visit for occupied Mesa 05, without touching existing orders.
 for number in [5,1,2,3,4,6,7]:
  state.update(start_error='CUSTOMER_TABLE_LOCKED',closed=False,empty_history=True,release_stale=True,table_number=number)
  signups=state['signups'];before=len(state['calls'])
  page.goto(url+'/pedido?t='+format(number+10,'064x'))
  page.wait_for_function("n=>document.getElementById('tableLabel').textContent==='Mesa '+String(n).padStart(2,'0')",arg=number)
  assert state['signups']==signups+1
  assert any(c[0]=='get_customer_orders' for c in state['calls'][before:])
  assert page.locator('.product button').first.is_enabled()
 assert len(state['writes'])==writes and len(state['orders'])==2
 assert all(c[2].startswith('Bearer eyJ') for c in state['calls'])
 assert not errors,errors
 print('PASS Mesa 05 and all seven QR entries recover empty visits; failed/malformed history blocks restart; existing mock orders unchanged. PASS ended visit from a different table recovers Mesa 03 and shared reentry for tables 01–07; different-table binding with existing orders stays blocked. PASS QR rescan after ended visit; no restart on tokenless reload, pending order, invalid QR, different table or unavailable table. PASS real Supabase 2.57.4 SDK: explicit bearer, 401/42501 menu recovery; order retry same key with one created mock order; persistent denial preserves cart and shows clickable in-cart recovery; same identity restored. Chromium mobile/iPhone UA, not physical iOS. All HTTP auth/RPCs mocked; no production writes.')
 browser.close()
server.shutdown()

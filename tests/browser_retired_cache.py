"""Retire a previously installed root worker, preserving other scopes and storage."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
site=root/'coffee1178-os-v1.0.1-stable/coffee1178-os-stable'
retired=(site/'service-worker.js').read_text()
updater=(site/'assets/customer-cache.mjs').read_text()
state={'retired':False}
legacy="self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));"
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path.startswith('/service-worker.js'):
   raw=(retired if state['retired'] else legacy).encode();self.send_response(200);self.send_header('Content-Type','application/javascript');self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(raw);return
  if self.path=='/probe':
   self.send_response(200);self.send_header('Content-Type','text/html');self.end_headers();self.wfile.write(b'<html><title>Probe</title></html>');return
  return super().do_GET()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(site)))
Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
 page=browser.new_page();page.goto(url+'/probe')
 page.evaluate("""async()=>{
 localStorage.setItem('coffee1178.customer.auth.v1','preserved-customer-auth');
 localStorage.setItem('coffee1178.customer.pending.test','preserved-pending-order');
 await caches.open('coffee1178-stable-v5');await caches.open('unrelated-cache');
 await navigator.serviceWorker.register('/service-worker.js');await navigator.serviceWorker.ready;
 await navigator.serviceWorker.register('/service-worker.js?test-other-scope',{scope:'/unrelated/'});
 }""")
 state['retired']=True
 page.evaluate('(source)=>import(URL.createObjectURL(new Blob([source],{type:"application/javascript"})))',updater)
 page.wait_for_function("async()=>!(await navigator.serviceWorker.getRegistrations()).some(r=>r.scope===location.origin+'/')")
 page.wait_for_function("async()=>!(await caches.keys()).includes('coffee1178-stable-v5')")
 assert page.evaluate("localStorage.getItem('coffee1178.customer.auth.v1')")=='preserved-customer-auth'
 assert page.evaluate("localStorage.getItem('coffee1178.customer.pending.test')")=='preserved-pending-order'
 assert page.evaluate("async()=>(await caches.keys()).includes('unrelated-cache')")
 assert page.evaluate("async()=>(await navigator.serviceWorker.getRegistrations()).some(r=>r.scope.endsWith('/unrelated/'))")
 print('PASS: root legacy worker removed, its caches retired; auth, pending orders, unrelated cache and scoped worker preserved. No live database writes.')
 browser.close()
server.shutdown()

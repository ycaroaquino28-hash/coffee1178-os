import {CustomerSessionRpc,customerErrorText as errorText} from './customer-session.mjs?v=session-recovery-20261206-01';
import {isOrderingEntry} from './customer-entry.mjs?v=public-menu-20261106-01';
import {menus,photoFileMap} from './customer-menu.mjs?v=mango-tropical-20261215-02';
import {availability,buildItems,OrderSender,money,escapeHtml as esc,statusLabel,MAX_UNITS,MAX_LINES,MAX_QUANTITY,MAX_NOTE} from './customer-core.mjs?v=tracking-20261106-01';
import {renderOrderTracking,mergeAcknowledgedOrders,POLL_INTERVAL_MS} from './customer-tracking.mjs?v=tracking-20261106-01';
const $=id=>document.getElementById(id);
const ui=Object.fromEntries(['cafeTab','houseTab','title','hint','products','count','cartItems','cartTotal','cartBtn','closeCart','overlay','sendOrder','sendMessage','customerMessage','tableLabel','connectionNote','orderStatus','newVisit','cartRecovery'].map(id=>[id,$(id)]));
const orderingMode=isOrderingEntry(location.pathname,location.search);
let active='cafe',cart={},catalog=[],connected=false,sender=null,client=null,customerApi=null,entryToken=null,orders=[],statusTimer,refreshing=false;
let lastFocus;
let statusFailures=0,renderedOrdersMarkup='';
const acknowledgedOrders=new Map();
const msg=text=>{ui.customerMessage.textContent=text;};
const cartCount=()=>Object.values(cart).reduce((sum,item)=>sum+item.quantity,0);
const visualById=id=>Object.values(menus).flat().find(p=>p.productId===id);
function render(){
 document.body.classList.toggle('house',active==='house');
 document.querySelector('meta[name="theme-color"]').content=active==='house'?'#241914':'#F1E8D8';
 ui.cafeTab.classList.toggle('active',active==='cafe');ui.houseTab.classList.toggle('active',active==='house');
 ui.cafeTab.setAttribute('aria-pressed',active==='cafe');ui.houseTab.setAttribute('aria-pressed',active==='house');
 ui.title.textContent=active==='cafe'?'Cafeteria 1178':'Coffee & House';
 ui.hint.textContent=active==='cafe'?'Cafés · confeitaria · salgados':'Drinks · petiscos · bebidas';
 document.querySelector('.tag').textContent=active==='house'?'ENTRE O CAFÉ E A NOITE':'UMA NOVA FORMA DE VIVER O CAFÉ';
 ui.products.innerHTML=menus[active].map((p,i)=>{
  const file=photoFileMap[p.name],src=file?(file.startsWith('./')?file:window.COFFEE_PHOTOS?.[file]):null;
  const full=['Mango Tropical','Espresso Tônica','Berlin Mango','Empada de Frango com Bacon',"Caffè d'Oro 43",'Aperol Spritz','Jamerson Pêssego & Lime','Morango Tropical','Brownie Meio Amargo com Nutella e Morango','Chá de Erva-doce','Chá de Erva-cidreira','Gin Beefeater com Morango','Gin Beefeater & Tônica'].includes(p.name);
  const available=availability(p,catalog,connected);
  const fullNote=['a1606d63-1b55-47da-915b-e1554bcfc80f','953a9be2-83fd-49cd-92f9-d32d18a70446'].includes(p.productId);
  const media=src?`<div class="product-media${full?' drink-full':''}"><img src="${esc(src)}" alt="${esc(p.name)}" loading="lazy" decoding="async"></div>`:'';
  return `<article class="product">${media}<h3>${esc(p.name)}</h3>${p.note?`<p${fullNote?' class="full-note"':''}>${esc(p.note)}</p>`:''}${p.preparationNote?`<details class="product-preparation"><summary>Sobre o preparo</summary><p class="full-note">${esc(p.preparationNote)}</p></details>`:''}${p.photoStatus&&!src?`<div class="photo-note">${esc(p.photoStatus)}</div>`:''}<div class="bottom"><span class="price">${money(p.price)}</span>${orderingMode?`<button class="add" data-add="${i}" ${!available.ok||sender?.pending?'disabled':''}>Adicionar +</button>`:''}</div>${!orderingMode||available.ok?'':`<span class="unavailable">${esc(available.reason)}</span>`}</article>`;
 }).join('');
 ui.products.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{
  if(sender?.pending||sender?.busy)return;
  const p=menus[active][+b.dataset.add];if(!availability(p,catalog,connected).ok)return;
  if(cartCount()>=MAX_UNITS||(!cart[p.productId]&&Object.keys(cart).length>=MAX_LINES))return msg('Limite do pedido atingido.');
  const item=cart[p.productId]||{quantity:0,note:''};if(item.quantity>=MAX_QUANTITY)return;
  cart[p.productId]={...item,quantity:item.quantity+1};ui.count.textContent=cartCount();
 });
 ui.count.textContent=cartCount();
}
function renderCart(){
 const locked=!!sender?.pending||!!sender?.busy;
 let total=0;
 ui.cartItems.innerHTML=Object.entries(cart).map(([id,item])=>{
  const p=visualById(id);if(!p)return '';
  total+=p.price*item.quantity;
  return `<div class="cartrow"><div><strong>${esc(p.name)}</strong><small>${money(p.price)} cada · Subtotal ${money(p.price*item.quantity)}</small><label><span class="photo-note">Observação</span><textarea class="customer-note" data-note="${id}" maxlength="${MAX_NOTE}" rows="2" placeholder="Ex.: sem açúcar" ${locked?'disabled':''}>${esc(item.note)}</textarea></label></div><div class="qty"><button data-minus="${id}" aria-label="Diminuir ${esc(p.name)}" ${locked?'disabled':''}>−</button><span>${item.quantity}</span><button data-plus="${id}" aria-label="Aumentar ${esc(p.name)}" ${locked||item.quantity>=MAX_QUANTITY?'disabled':''}>+</button></div></div>`;
 }).join('')||'<div class="empty-cart">Nenhum produto selecionado.</div>';
 ui.cartTotal.textContent=money(total);
 ui.sendOrder.disabled=!connected||!Object.keys(cart).length||!!sender?.busy;
 ui.sendOrder.textContent=sender?.busy?'Enviando…':sender?.pending?'Confirmar envio anterior':'Enviar pedido';
 ui.cartItems.querySelectorAll('[data-note]').forEach(input=>input.oninput=()=>{cart[input.dataset.note].note=input.value;});
 ui.cartItems.querySelectorAll('[data-minus]').forEach(b=>b.onclick=()=>{if(locked)return;const id=b.dataset.minus;if(--cart[id].quantity<=0)delete cart[id];renderCart();ui.count.textContent=cartCount();});
 ui.cartItems.querySelectorAll('[data-plus]').forEach(b=>b.onclick=()=>{if(locked||cartCount()>=MAX_UNITS)return;cart[b.dataset.plus].quantity++;renderCart();ui.count.textContent=cartCount();});
}
function openCart(){if(!orderingMode)return;lastFocus=document.activeElement;renderCart();ui.overlay.classList.add('open');ui.overlay.setAttribute('aria-hidden','false');document.body.classList.add('cart-open');ui.closeCart.focus();}
function closeCart(){ui.overlay.classList.remove('open');ui.overlay.setAttribute('aria-hidden','true');document.body.classList.remove('cart-open');lastFocus?.focus();}
ui.cafeTab.onclick=()=>{active='cafe';render();};ui.houseTab.onclick=()=>{active='house';render();};
ui.cartBtn.onclick=openCart;ui.closeCart.onclick=closeCart;ui.overlay.onclick=e=>{if(e.target===ui.overlay)closeCart();};
document.addEventListener('keydown',e=>{
 if(!ui.overlay.classList.contains('open'))return;
 if(e.key==='Escape')closeCart();
 if(e.key==='Tab'){
  const nodes=[...ui.overlay.querySelectorAll('button:not(:disabled),textarea:not(:disabled)')];
  const first=nodes[0],last=nodes.at(-1);
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
 }
});
function invalidate(error){
 if(['CUSTOMER_SESSION_INVALID','CUSTOMER_AUTH_REQUIRED','CUSTOMER_TABLE_LOCKED','CUSTOMER_QR_INVALID'].includes(error?.message)){
  connected=false;clearTimeout(statusTimer);render();renderCart();msg(errorText(error));offerRecovery(error);
 }
}
function renderOrders(){
 const markup=orders.map(renderOrderTracking).join('');
 // Avoid repainting/announcing unchanged cards on every poll.
 if(markup!==renderedOrdersMarkup){ui.orderStatus.innerHTML=markup;renderedOrdersMarkup=markup;}
}
async function refreshStatus(){
 if(!connected||refreshing||document.hidden||!navigator.onLine)return;
 refreshing=true;clearTimeout(statusTimer);
 try{
  const {data,error}=await customerApi.call('get_customer_orders');if(error)throw error;
  orders=mergeAcknowledgedOrders(data||[],acknowledgedOrders);statusFailures=0;
  renderOrders();ui.connectionNote.textContent='Pedidos enviados para a equipe da Coffee 1178.';
 }catch(error){statusFailures++;invalidate(error);ui.connectionNote.textContent='Acompanhamento indisponível. Tentaremos novamente.';}
 finally{
  refreshing=false;
  if(connected&&!document.hidden&&navigator.onLine){
   const delay=statusFailures?Math.min(30000,POLL_INTERVAL_MS*2**Math.min(statusFailures,3)):POLL_INTERVAL_MS;
   statusTimer=setTimeout(refreshStatus,delay);
  }
 }
}
ui.sendOrder.onclick=async()=>{
 if(!connected||!sender||sender.busy)return;
 // Verify current prices/availability before a NEW submission. A retry must use
 // the exact original payload/key even if the menu subsequently changed.
 try{
  if(!sender.pending){
   const {data,error}=await customerApi.call('get_customer_menu');if(error)throw error;catalog=data||[];
   buildItems(cart);
   for(const id of Object.keys(cart))if(!availability(visualById(id),catalog,true).ok)throw new Error('CUSTOMER_PRODUCT_UNAVAILABLE');
  }
  const expectedTotal=sender.pending?.expectedTotal ?? Object.entries(cart).reduce((sum,[id,item])=>sum+visualById(id).price*item.quantity,0);
  const sentItems=Object.entries(cart).map(([id,item])=>({name:visualById(id).name,quantity:item.quantity,note:item.note.trim()||null}));
  const promise=sender.send(cart,expectedTotal);renderCart();render();
  const result=await promise;
  acknowledgedOrders.set(result.id,{id:result.id,number:result.number,status:'sent',total_cents:result.total_cents,items:sentItems,created_at:new Date().toISOString()});
  orders=mergeAcknowledgedOrders(orders,acknowledgedOrders);renderOrders();
  cart={};render();renderCart();
  ui.sendMessage.textContent=`Pedido #${result.number} enviado com sucesso. Total confirmado: ${money(result.total_cents)}.`;
  msg('Pedido enviado com sucesso. Acompanhe o preparo abaixo.');
  closeCart();
  [...ui.orderStatus.querySelectorAll('[data-order-id]')].find(el=>el.dataset.orderId===result.id)?.scrollIntoView({block:'nearest'});
  await refreshStatus();
 }catch(error){ui.sendMessage.textContent=errorText(error);invalidate(error);}
 finally{renderCart();render();}
};
document.addEventListener('visibilitychange',()=>{clearTimeout(statusTimer);if(!document.hidden)refreshStatus();});
window.addEventListener('online',()=>{if(connected)refreshStatus();});
window.addEventListener('offline',()=>{clearTimeout(statusTimer);ui.connectionNote.textContent='Sem conexão. Nenhum pedido será enviado automaticamente.';});
function offerRecovery(error){
 if(error?.message==='CUSTOMER_AUTH_REQUIRED' && customerApi){
  ui.newVisit.textContent='Revalidar sessão';ui.newVisit.hidden=false;ui.cartRecovery.hidden=false;ui.cartRecovery.onclick=()=>ui.newVisit.click();
  ui.newVisit.onclick=async()=>{
   ui.newVisit.disabled=true;ui.cartRecovery.disabled=true;
   try{
    await customerApi.renew();
    const started=await customerApi.call('start_customer_session',{p_token:null});if(started.error)throw started.error;
    const menu=await customerApi.call('get_customer_menu');if(menu.error)throw menu.error;
    catalog=menu.data||[];connected=true;ui.tableLabel.textContent=`Mesa ${String(started.data.table_number).padStart(2,'0')}`;
    if(!sender){
     sender=new OrderSender({rpc:(...args)=>customerApi.call(...args),storage:localStorage,storageKey:`coffee1178.customer.pending.${customerApi.userId}`});
     if(sender.pending)cart=Object.fromEntries(sender.pending.items.map(i=>[i.product_id,{quantity:i.quantity,note:i.note||''}]));
    }
    ui.newVisit.hidden=true;ui.cartRecovery.hidden=true;ui.sendMessage.textContent='';msg('Sessão revalidada. Confira o carrinho e toque em Enviar pedido.');render();renderCart();await refreshStatus();
   }catch(error){connected=false;ui.sendMessage.textContent=errorText(error);msg(errorText(error));offerRecovery(error);}
   finally{ui.newVisit.disabled=false;ui.cartRecovery.disabled=false;}
  };
 }else if(error?.message==='CUSTOMER_SESSION_INVALID' && client){
  ui.cartRecovery.hidden=true;
  if(sender?.pending){
   ui.newVisit.hidden=true;ui.cartRecovery.hidden=true;const notice='Sua sessão foi encerrada e há um envio aguardando confirmação. Consulte a equipe antes de iniciar outra visita.';msg(notice);ui.sendMessage.textContent=notice;return;
  }
  if(!entryToken){ui.newVisit.hidden=true;return;}
  ui.newVisit.textContent='Iniciar nova visita';ui.newVisit.hidden=false;
  ui.newVisit.onclick=async()=>{
   if(sender?.pending)return;
   ui.newVisit.disabled=true;ui.cartRecovery.disabled=true;
   try{
    const token=entryToken;
    const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;
    sender=null;customerApi=null;cart={};orders=[];acknowledgedOrders.clear();renderOrders();ui.newVisit.hidden=true;
    await boot(token);
   }catch(error){msg(errorText(error));}
   finally{ui.newVisit.disabled=false;ui.cartRecovery.disabled=false;}
  };
 }
}
async function boot(qrToken, freshVisit=false){
 ui.cartBtn.hidden=!orderingMode;
 ui.cartBtn.disabled=!orderingMode;
 const footer=ui.cartBtn.closest('.bar');if(footer)footer.hidden=!orderingMode;
 ui.orderStatus.hidden=!orderingMode;
 render();
 if(!orderingMode){
  ui.tableLabel.textContent='Cardápio';
  document.title='Coffee 1178 & House — Cardápio';
  msg('Escaneie o QR da sua mesa para fazer pedidos no local. Aqui você pode consultar o cardápio.');
  return; // Do not load the SDK, read saved auth or call any customer RPC.
 }
 const params=new URLSearchParams(location.search),token=qrToken ?? params.get('t');
 entryToken=token;
 if(token!==null&&!/^[0-9a-f]{64}$/.test(token)){msg('QR inválido. Use o QR da sua mesa.');return;}
 // Remove the bearer QR from browser history before loading any external SDK.
 if(token!==null){params.delete('t');history.replaceState(null,'','/pedido'+(params.size?'?'+params:'')+location.hash);}
 const cfg=window.COFFEE1178_CONFIG||{};
 if(!cfg.SUPABASE_URL||!cfg.SUPABASE_KEY){msg('Autoatendimento em preparação. Consulte a equipe.');return;}
 try{
  const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.57.4/+esm');
  client=createClient(cfg.SUPABASE_URL,cfg.SUPABASE_KEY,{auth:{storageKey:'coffee1178.customer.auth.v1',persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
  let {data:{session},error}=await client.auth.getSession();if(error)throw error;
  if(!session){if(!token){msg('Escaneie o QR da sua mesa para iniciar.');return;}const res=await client.auth.signInAnonymously();if(res.error)throw res.error;session=res.data.session;}
  if(!session?.user?.is_anonymous)throw new Error('CUSTOMER_AUTH_REQUIRED');
  customerApi=new CustomerSessionRpc({auth:client.auth,rpc:(...args)=>client.rpc(...args),userId:session.user.id});
  sender=new OrderSender({rpc:(...args)=>customerApi.call(...args),storage:localStorage,storageKey:`coffee1178.customer.pending.${session.user.id}`});
  // Load the durable confirmation before server validation, so a closed session
  // cannot offer a new identity while an earlier submission is still uncertain.
  if(sender.pending)cart=Object.fromEntries(sender.pending.items.map(i=>[i.product_id,{quantity:i.quantity,note:i.note||''}]));
  const started=await customerApi.call('start_customer_session',{p_token:token});
  // A QR scan validates the token first. For a different table the server
  // returns TABLE_LOCKED before checking whether the previous visit has ended.
  // Ask about that existing visit WITHOUT the new token. It can be left
  // only if ended, or if the server confirms it has never placed any orders.
  // This creates a distinct visit; it never reassigns the old session/table.
  let restartableVisit=started.error?.message==='CUSTOMER_SESSION_INVALID';
  if(started.error?.message==='CUSTOMER_TABLE_LOCKED' && token && !freshVisit && !sender.pending){
   const previous=await customerApi.call('start_customer_session',{p_token:null});
   restartableVisit=previous.error?.message==='CUSTOMER_SESSION_INVALID';
   if(!previous.error){
    const history=await customerApi.call('get_customer_orders');
    if(history.error)throw history.error;
    restartableVisit=Array.isArray(history.data) && history.data.length===0;
   }
  }
  // Never infer an empty visit from a failed/malformed response, restart a
  // tokenless reload or abandon an uncertain submission; retry at most once.
  if(restartableVisit && token && !freshVisit && !sender.pending){
   const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;
   sender=null;customerApi=null;orders=[];acknowledgedOrders.clear();renderOrders();
   return await boot(token,true);
  }
  if(started.error)throw started.error;
  const menu=await customerApi.call('get_customer_menu');if(menu.error)throw menu.error;
  catalog=menu.data||[];connected=true;
  ui.tableLabel.textContent=`Mesa ${String(started.data.table_number).padStart(2,'0')}`;
  if(sender.pending){cart=Object.fromEntries(sender.pending.items.map(i=>[i.product_id,{quantity:i.quantity,note:i.note||''}]));msg('Há um envio aguardando confirmação. Abra o carrinho para confirmar com segurança.');}
  else msg('Escolha seus produtos e envie o pedido.');
  render();await refreshStatus();
 }catch(error){
  connected=false;msg(errorText(error));render();
  offerRecovery(error);
 }
}
boot();

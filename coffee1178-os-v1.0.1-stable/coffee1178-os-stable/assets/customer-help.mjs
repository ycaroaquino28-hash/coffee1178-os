// Public AI helper: sends only an explicit public-menu question to the server.
// No customer auth, storage, order, admin or payment APIs.
// Button adapted from Uiverse Tangerine Position; MIT notice in customer-help.css
// and licenses/uiverse-tangerine-position-MIT.txt.
import {publicHours} from './customer-public-hours.mjs?v=hours-20261209-01';
import {helpEditorial} from './customer-help-editorial.mjs?v=del-valle-sabores-20261209-03';
import {menus} from './customer-menu.mjs?v=del-valle-sabores-20261209-03';
import {money} from './customer-core.mjs?v=tracking-20261106-01';
const widget=document.createElement('aside');
widget.className='help-widget';widget.setAttribute('aria-label','Ajuda com o cardápio');
widget.innerHTML=`<section class="help-panel" id="menuHelpPanel" role="dialog" aria-labelledby="menuHelpTitle" hidden>
 <header class="help-head"><h2 id="menuHelpTitle">Posso ajudar?</h2><button class="help-close" type="button" aria-label="Fechar ajuda">×</button></header>
 <div class="help-body"><p class="help-intro">Ajuda com IA para escolher seu momento.</p>
 <nav class="help-shortcuts" aria-label="Atalhos de ajuda">
 <button type="button" class="help-shortcut" data-help="alcohol-free" aria-pressed="false">Sem álcool</button>
 <button type="button" class="help-shortcut" data-help="coffee" aria-pressed="false">O que combina com meu café?</button>
 <button type="button" class="help-shortcut" data-help="hours" aria-pressed="false">Ver horários</button>
 </nav><form class="help-question-form"><label for="helpQuestion">O que você gostaria de saber?</label><textarea id="helpQuestion" maxlength="400" rows="2" placeholder="Ex.: quero uma bebida leve sem álcool" aria-describedby="helpPrivacy" required></textarea><p id="helpPrivacy">Não informe dados pessoais.</p><button type="submit" class="help-ask">Perguntar</button></form><div class="help-results" aria-live="polite" aria-atomic="true"></div></div></section>
 <button class="help-trigger" type="button" aria-expanded="false" aria-controls="menuHelpPanel">
 <span class="help-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 11.5a8 8 0 0 1-8 7.5H7l-4 3v-7a7 7 0 0 1-1-3.5A8 8 0 0 1 10 4h2a8 8 0 0 1 8 7.5Z"/><path d="M7 10h8M7 14h5"/></svg></span>
 <span class="tng-btn__label">Posso ajudar?</span><span class="help-chevron" aria-hidden="true"><svg viewBox="0 0 256 256"><path d="m90 54 74 74-74 74 11 12 86-86-86-86Z"/></svg></span></button>`;
document.body.append(widget);
const trigger=widget.querySelector('.help-trigger'),panel=widget.querySelector('.help-panel'),close=widget.querySelector('.help-close'),results=widget.querySelector('.help-results');
const bar=document.querySelector('.bar');
function position(){
 const viewport=window.visualViewport;
 const height=viewport?.height??innerHeight;
 const rect=bar?.getBoundingClientRect();
 const visible=bar&&!bar.hidden&&getComputedStyle(bar).display!=='none'&&getComputedStyle(bar).visibility!=='hidden';
 const keyboardGap=Math.max(0,innerHeight-height-(viewport?.offsetTop??0));
 const footer=visible?Math.max(0,innerHeight-rect.top):0;
 const floor=Math.max(footer,keyboardGap)+16;
 widget.style.setProperty('--help-floor',`${floor}px`);
 const actualFloor=parseFloat(getComputedStyle(widget).bottom)||floor;
 widget.style.setProperty('--help-room',`${Math.max(60,height-Math.max(0,actualFloor-keyboardGap)-trigger.offsetHeight-24)}px`);
}
function setOpen(open,restore=true){
 panel.hidden=!open;trigger.setAttribute('aria-expanded',String(open));position();
 if(open)close.focus();else if(restore)trigger.focus();
}
trigger.addEventListener('click',()=>setOpen(panel.hidden));
close.addEventListener('click',()=>setOpen(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.preventDefault();setOpen(false);}});
document.addEventListener('click',e=>{if(!panel.hidden&&!widget.contains(e.target))setOpen(false,false);});
window.addEventListener('resize',position);window.visualViewport?.addEventListener('resize',position);window.visualViewport?.addEventListener('scroll',position);
if(bar)new ResizeObserver(position).observe(bar);
new MutationObserver(()=>{if(document.body.classList.contains('cart-open'))setOpen(false,false);position();}).observe(document.body,{attributes:true,attributeFilter:['class']});
if(bar)new MutationObserver(position).observe(bar,{attributes:true,attributeFilter:['hidden','class','style']});
const node=(tag,text,className)=>{const el=document.createElement(tag);el.textContent=text;if(className)el.className=className;return el;};
function showItems(title,items,group,answer){
 results.replaceChildren(node('h3',title));
 if(answer)results.append(node('p',answer));
 if(items.length)results.append(node('p','Preços do cardápio. Confirme a disponibilidade com a equipe.','help-availability'));
 if(!items.length)return;
 for(const item of items){
  const card=node('article','','help-item');
  card.append(node('h4',item.name),node('span',money(item.price),'help-price'));
  if(item.note)card.append(node('p',item.note));
  const editorial=helpEditorial[item.productId];
  if(editorial){const curiosity=node('details','','help-curiosity');curiosity.append(node('summary','Uma curiosidade'),node('p',editorial.curiosity));card.append(curiosity);}
  if(!item.mappingReviewed)card.append(node('p','Item em conferência. Consulte a equipe.'));
  const view=node('button','Ver no cardápio','help-view');view.type='button';
  view.addEventListener('click',()=>{
   const section=group||(menus.cafe.some(p=>p.productId===item.productId)?'cafe':'house');
   document.getElementById(section==='house'?'houseTab':'cafeTab').click();setOpen(false,false);
   const product=[...document.querySelectorAll('.product')].find(el=>el.querySelector('h3')?.textContent===item.name);
   if(product){product.setAttribute('tabindex','-1');product.focus({preventScroll:true});product.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});}
  });card.append(view);results.append(card);
 }
}
function showHours(){
 results.replaceChildren(node('h3','Nossos horários.'));
 const cafe=node('section','','help-hours-cafe');cafe.setAttribute('aria-label',publicHours.cafe.name);
 cafe.append(node('h4',publicHours.cafe.name));
 const rows=document.createElement('dl');
 for(const slot of publicHours.cafe.slots){const row=node('div','','help-hours-row');row.append(node('dt',slot.days),node('dd',slot.time));rows.append(row);}
 cafe.append(rows);
 const house=node('section','','help-hours-event');house.setAttribute('aria-label',publicHours.house.name);
 house.append(node('small','EDIÇÃO MENSAL','help-hours-kicker'),node('h4',publicHours.house.name),node('p',publicHours.house.recurrence),node('strong',publicHours.house.time),node('small',publicHours.house.tagline,'help-hours-tagline'));
 results.append(cafe,house);
}
let asking=false;
const form=widget.querySelector('.help-question-form'),input=widget.querySelector('#helpQuestion');
async function ask(question){
 if(asking||!question.trim())return;
 asking=true;results.setAttribute('aria-busy','true');
 results.replaceChildren(node('p','Consultando o cardápio…','help-thinking'));
 widget.querySelectorAll('[data-help],.help-ask').forEach(b=>b.disabled=true);
 input.disabled=true;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),22000);
 try{
  const response=await fetch('/.netlify/functions/menu-help',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:question.trim()}),signal:controller.signal});
  const data=await response.json().catch(()=>null);
  if(!response.ok)throw new Error(response.status===429?'Muitas perguntas em sequência. Aguarde um minuto e tente novamente.':data?.error||'A IA não está disponível agora. Tente novamente em instantes.');
  const publicItems=[...new Map(Object.values(menus).flat().map(p=>[p.productId,p])).values()];
  if(typeof data?.answer!=='string'||!Array.isArray(data.product_ids)||data.product_ids.some(id=>!publicItems.some(p=>p.productId===id)))throw new Error('Não consegui validar a resposta. Consulte a equipe.');
  if(data.hours===true)showHours();else showItems('Para o seu momento.',data.product_ids.map(id=>publicItems.find(p=>p.productId===id)),null,data.answer);
 }catch(error){results.replaceChildren(node('p',error.name==='AbortError'?'A resposta demorou mais que o esperado. Tente novamente ou consulte a equipe.':error.message));}
 finally{clearTimeout(timer);asking=false;results.removeAttribute('aria-busy');input.disabled=false;widget.querySelectorAll('[data-help],.help-ask').forEach(b=>b.disabled=false);position();
  requestAnimationFrame(()=>{if(!panel.hidden)panel.scrollTo({top:Math.max(0,results.offsetTop-widget.querySelector('.help-head').offsetHeight-12),behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});});
 }
}
const questions={'alcohol-free':'Quais são os drinks sem álcool do cardápio?','coffee':'O que combina com meu café? Sugira opções de confeitaria ou salgados do cardápio.','hours':'Quais são os horários de funcionamento?'};
widget.querySelectorAll('[data-help]').forEach(button=>button.addEventListener('click',()=>{
 widget.querySelectorAll('[data-help]').forEach(other=>other.setAttribute('aria-pressed',String(other===button)));
 if(button.dataset.help==='hours'){showHours();position();requestAnimationFrame(()=>panel.scrollTo({top:Math.max(0,results.offsetTop-widget.querySelector('.help-head').offsetHeight-12),behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'}));}
 else ask(questions[button.dataset.help]);
}));
form.addEventListener('submit',event=>{event.preventDefault();ask(input.value);});
position();

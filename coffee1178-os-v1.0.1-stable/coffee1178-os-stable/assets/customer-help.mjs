// Public-menu helper only: no auth, storage, fetch, order, admin or payment APIs.
// Button adapted from Uiverse Tangerine Position; MIT notice in customer-help.css
// and licenses/uiverse-tangerine-position-MIT.txt.
import {menus} from './customer-menu.mjs?v=chas-beefeater-20261204-10';
import {money} from './customer-core.mjs?v=tracking-20261106-01';
const widget=document.createElement('aside');
widget.className='help-widget';widget.setAttribute('aria-label','Ajuda com o cardápio');
widget.innerHTML=`<section class="help-panel" id="menuHelpPanel" role="dialog" aria-labelledby="menuHelpTitle" hidden>
 <header class="help-head"><h2 id="menuHelpTitle">Posso ajudar?</h2><button class="help-close" type="button" aria-label="Fechar ajuda">×</button></header>
 <div class="help-body"><p class="help-intro">Uma pausa para escolher o seu momento.</p>
 <nav class="help-shortcuts" aria-label="Atalhos de ajuda">
 <button type="button" class="help-shortcut" data-help="alcohol-free" aria-pressed="false">Sem álcool</button>
 <button type="button" class="help-shortcut" data-help="coffee" aria-pressed="false">O que combina com meu café?</button>
 <button type="button" class="help-shortcut" data-help="hours" aria-pressed="false">Ver horários</button>
 </nav><div class="help-results" aria-live="polite" aria-atomic="true"></div></div></section>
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
function showItems(title,items,group){
 results.replaceChildren(node('h3',title),node('p','Preços do cardápio. Confirme a disponibilidade com a equipe.','help-availability'));
 if(!items.length){results.append(node('p','Não há opções identificadas nesta seção do cardápio.'));return;}
 for(const item of items){
  const card=node('article','','help-item');
  card.append(node('h4',item.name),node('span',money(item.price),'help-price'));
  if(item.note)card.append(node('p',item.note));
  if(!item.mappingReviewed)card.append(node('p','Item em conferência. Consulte a equipe.'));
  const view=node('button','Ver no cardápio','help-view');view.type='button';
  view.addEventListener('click',()=>{
   document.getElementById(group==='house'?'houseTab':'cafeTab').click();setOpen(false,false);
   const product=[...document.querySelectorAll('.product')].find(el=>el.querySelector('h3')?.textContent===item.name);
   if(product){product.setAttribute('tabindex','-1');product.focus({preventScroll:true});product.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});}
  });card.append(view);results.append(card);
 }
}
widget.querySelectorAll('[data-help]').forEach(button=>button.addEventListener('click',()=>{
 widget.querySelectorAll('[data-help]').forEach(other=>other.setAttribute('aria-pressed',String(other===button)));
 if(button.dataset.help==='alcohol-free')showItems('Leves, sem álcool.',menus.house.filter(item=>/sem álcool/i.test(item.note||'')),'house');
 if(button.dataset.help==='coffee')showItems('Para acompanhar seu café.',menus.cafe.filter(item=>/croissant|brownie|pão|tortinha|bolo/i.test(item.name)),'cafe');
 if(button.dataset.help==='hours')results.replaceChildren(node('h3','Horários'),node('p','Os horários ainda não estão informados neste cardápio. Consulte a equipe.'));
}));
position();

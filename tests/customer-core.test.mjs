import test from 'node:test';
import assert from 'node:assert/strict';
import {availability,buildItems,OrderSender,escapeHtml,statusLabel} from '../coffee1178-os-v1.0.1-stable/coffee1178-os-stable/assets/customer-core.mjs';
import {menus,photoFileMap} from '../coffee1178-os-v1.0.1-stable/coffee1178-os-stable/assets/customer-menu.mjs';
import fs from 'node:fs';
const id='8a451ca7-c780-40ba-ad3d-00a5675cb298';
const cart=()=>({[id]:{quantity:2,note:' sem sal '}});
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
const result={id:'order-1',number:1,total_cents:3980};
test('payload excludes browser prices, table and session; bounds are enforced',()=>{
 assert.deepEqual(buildItems(cart()),[{product_id:id,quantity:2,note:'sem sal'}]);
 for(const quantity of [0,-1,1.5,100,NaN,'2'])assert.throws(()=>buildItems({[id]:{quantity,note:''}}));
 assert.throws(()=>buildItems({[id]:{quantity:2,note:'x'.repeat(301)}}));
 assert.throws(()=>buildItems({}));
});
test('SQL product IDs are associated while photos and Caffè price remain approved',()=>{
 const p=menus.house.find(p=>p.name==="Caffè d'Oro 43");assert.equal(p.price,3290);assert.equal(p.productId,'8b19f66e-a480-4ad3-af32-ebb95e94e696');
 assert.equal(photoFileMap["Gin Beefeater & Tônica"],'./assets/menu/gin-tonica.png');
 assert.equal(photoFileMap['Aperol Spritz'],'aperol.jpg');assert.equal(photoFileMap["Caffè d'Oro 43"],'caffe-doro.jpg');
});
test('inactive/absent products, unresolved aliases and changed prices fail closed',()=>{
 const p=menus.cafe.find(p=>p.name==='Croissant Canastra');
 assert.equal(availability(p,[{id:p.productId,price_cents:p.price}],true).ok,true);
 assert.equal(availability(p,[],true).ok,false);
 assert.equal(availability(p,[{id:p.productId,price_cents:1}],true).ok,false);
 assert.equal(availability({...p,mappingReviewed:false},[{id:p.productId,price_cents:p.price}],true).ok,false);
 assert.equal(availability(p,[{id:p.productId,price_cents:p.price}],false).ok,false);
});
test('double click makes only one network request',async()=>{
 let done,calls=0;
 const sender=new OrderSender({storage:memory(),storageKey:'k',uuid:()=> 'key',rpc:()=>{calls++;return new Promise(r=>done=r);}});
 const first=sender.send(cart(),3980);await assert.rejects(()=>sender.send(cart(),3980),/já está/);
 assert.equal(calls,1);done({data:result});assert.deepEqual(await first,result);assert.equal(sender.pending,null);
});
test('lost acknowledgement and page reload retain the same idempotency key',async()=>{
 const store=memory(),calls=[];
 const fail=new OrderSender({storage:store,storageKey:'k',uuid:()=> 'same-key',rpc:async(name,args)=>{calls.push(args);throw new Error('network');}});
 await assert.rejects(()=>fail.send(cart(),3980));assert.equal(fail.busy,false);
 const retry=new OrderSender({storage:store,storageKey:'k',uuid:()=> 'must-not-be-used',rpc:async(name,args)=>{calls.push(args);return {data:result};}});
 await retry.send(cart(),3980);assert.deepEqual(calls[0],calls[1]);assert.equal(store.getItem('k'),null);
});
test('uncertain submission cannot be replaced by an edited cart',async()=>{
 let calls=0;const sender=new OrderSender({storage:memory(),storageKey:'k',rpc:async()=>{calls++;throw new Error('timeout');}});
 await assert.rejects(()=>sender.send(cart(),3980));
 await assert.rejects(()=>sender.send({[id]:{quantity:3,note:''}},5970),/envio anterior/);assert.equal(calls,1);
});
test('storage failure prevents sending an order without a durable key',async()=>{
 let calls=0;const sender=new OrderSender({storage:{getItem:()=>null,setItem:()=>{throw Error('full');}},storageKey:'k',rpc:async()=>{calls++;}});
 await assert.rejects(()=>sender.send(cart(),3980));await assert.rejects(()=>sender.send(cart(),3980));assert.equal(calls,0);
});
test('escape user/product text and map operational statuses',()=>{
 assert.equal(escapeHtml('<img onerror="x">'),'&lt;img onerror=&quot;x&quot;&gt;');
 assert.equal(statusLabel('sent'),'Pedido recebido');assert.equal(statusLabel('preparing'),'Preparando');assert.equal(statusLabel('ready'),'Pronto para servir');
});
test('prepared SQL does not modify staff RPCs or grant customer access to operational tables',()=>{
 const sql=fs.readFileSync(new URL('../supabase/proposals/customer_self_service.sql',import.meta.url),'utf8');
 assert(!/create (or replace )?function public\.create_order\(/i.test(sql));
 assert(!/grant select[^;]*to authenticated/i.test(sql));
 assert(sql.includes('nobypassrls'));assert(sql.includes('orders_source_consistency'));
 assert(sql.includes('primary key(session_id,request_key)'));
});

test('a definite server rejection unlocks cart editing; network errors do not',async()=>{
 const sender=new OrderSender({storage:memory(),storageKey:'k',rpc:async()=>({error:{code:'P0001',message:'CUSTOMER_PRODUCT_UNAVAILABLE'}})});
 await assert.rejects(()=>sender.send(cart(),3980));assert.equal(sender.pending,null);
});

test('expected checkout total is only sent as a consent guard',async()=>{
 let sent;const sender=new OrderSender({storage:memory(),storageKey:'k',rpc:async(name,args)=>{sent=args;return {data:result};}});
 await sender.send(cart(),3980);assert.equal(sent.p_expected_total_cents,3980);assert(!('price_cents' in sent.p_items[0]));
});

test('approved commercial products use exact names, prices and UUIDs and can be ordered',()=>{
 const catalog=JSON.parse(fs.readFileSync(new URL('fixtures/products.json',import.meta.url),'utf8'));
 const approved=[['Coca-Cola Original 350 ml',700,'145c5004-b381-4061-a431-2e3185251b1d'],['Coca-Cola Zero 350 ml',700,'bf586ace-5b11-4b38-9002-1cc693f42a1f'],['Suco de Uva em Lata',800,'6f951d49-cab7-4382-ba98-000f345d0645'],["Leite e Canela",890,'120ca94f-5925-420c-8522-972555a27b4a']];
 for(const [name,price,id] of approved){
  const entries=Object.values(menus).flat().filter(p=>p.name===name);assert(entries.length);
  for(const item of entries){assert.equal(item.productId,id);assert.equal(item.price,price);assert.equal(item.mappingReviewed,true);assert.equal(availability(item,catalog,true).ok,true);}
  const p=catalog.find(p=>p.id===id);assert.equal(p.name,name);assert.equal(p.price_cents,price);assert.equal(p.active,true);
 }
 assert.equal(photoFileMap["Leite e Canela"],'latte-cannella.webp');
});
test('all confirmed products are available and reconciliation has no price/missing differences',()=>{
 const blocked=[];
 const catalog=JSON.parse(fs.readFileSync(new URL('fixtures/products.json',import.meta.url),'utf8'));
 const unique=[...new Map(Object.values(menus).flat().map(p=>[p.name,p])).values()];
 assert.deepEqual(unique.filter(p=>!availability(p,catalog,true).ok).map(p=>p.name).sort(),blocked);
 const rows=JSON.parse(fs.readFileSync(new URL('../docs/product-reconciliation.json',import.meta.url),'utf8'));
 assert.equal(rows.length,52);assert.equal(catalog.length,52);
 assert.equal(rows.filter(r=>r.situation==='igual').length,52);
 assert.equal(rows.filter(r=>r.situation==='nome diferente').length,0);
 for(const item of unique){const r=rows.find(r=>r.product_id===item.productId);assert.equal(r.product_id,item.productId);assert.equal(item.name,r.supabase);assert.equal(r.site,item.name);assert.equal(r.site_price_cents,item.price);assert.equal(r.supabase_price_cents,item.price);}
});

test('tortinha is available with the active staging UUID and unchanged price',()=>{
 const catalog=JSON.parse(fs.readFileSync(new URL('fixtures/products.json',import.meta.url),'utf8'));
 const item=menus.cafe.find(p=>p.name==="Tortinha de Frango");
 assert.equal(item.productId,'8abb0c24-242d-4e95-96a1-d79f0c1ccde2');assert.equal(item.price,790);assert.equal(item.mappingReviewed,true);assert.equal(availability(item,catalog,true).ok,true);
});

test('approved bread fillings and renamed nonalcoholic drink remain distinct from Misto and gin',()=>{
 const catalog=JSON.parse(fs.readFileSync(new URL('fixtures/products.json',import.meta.url),'utf8'));
 const bread=menus.cafe.find(p=>p.productId==='74aba9dc-3324-4fcb-90a9-8bfc933e145b');
 const cream=menus.cafe.find(p=>p.productId==='9e0d939a-eb61-4b83-a29a-93bc0a1b8656');
 const misto=menus.cafe.find(p=>p.productId==='da53e562-0d92-43e1-861d-cd741ed21b78');
 const apple=menus.house.find(p=>p.productId==='49a1f1d3-6944-4286-a2e4-97cffc2dc7a2');
 const gin=menus.house.find(p=>p.productId==='e56b12e0-23b8-46b5-9533-cb2fae3ede78');
 assert.equal(bread.price,990);assert.match(bread.name,/Queijo Canastra & Presunto/);assert.equal(misto.price,1890);assert.notEqual(bread.productId,misto.productId);
 assert.equal(cream.price,790);assert.equal(apple.price,1490);assert.match(apple.note,/Drink sem álcool.*polpa de morango.*hortelã.*gelo.*água com gás/);assert.equal(gin.price,2390);assert.notEqual(apple.productId,gin.productId);
 for(const p of [bread,cream,apple])assert.equal(availability(p,catalog,true).ok,true);
 assert.equal(photoFileMap[bread.name],'image-8-.jpg');assert.equal(photoFileMap[cream.name],'image-7-.jpg');
});

test('carrot cake follows the current Ganache name with its original image, UUID and price',()=>{
 const catalog=JSON.parse(fs.readFileSync(new URL('fixtures/products.json',import.meta.url),'utf8'));
 const p=menus.cafe.find(p=>p.productId==='98e0913e-3ce3-4c63-a9b1-10c3c3a70d49');
 assert.equal(p.name,"Bolo de Cenoura com Ganache");assert.equal(p.price,990);assert.equal(p.mappingReviewed,true);assert.equal(availability(p,catalog,true).ok,true);assert.equal(photoFileMap[p.name],'image-20261103-145520-.jpg');
});

test('Jamerson uses the existing UUID and official price without the previous vodka photo',()=>{
 const p=menus.house.find(p=>p.productId==='1a24b80e-fa11-4e8d-a11c-048e953cbde5');
 assert.equal(p.name,'Jamerson Pêssego & Lime');assert.equal(p.price,2990);assert.equal(photoFileMap[p.name],'./assets/menu/jamerson-pessego-lime.png');assert.match(p.note,/Whisky/);
 const drink=menus.house.find(p=>p.productId==='49a1f1d3-6944-4286-a2e4-97cffc2dc7a2');assert.equal(drink.name,'Morango Tropical');assert.equal(photoFileMap[drink.name],'./assets/menu/morango-tropical-aprovado.webp');assert(!drink.note.includes('maçã'));
});

test('Tial Kids is available in both sections at 450 cents without photo',()=>{
 const catalog=JSON.parse(fs.readFileSync(new URL('fixtures/products.json',import.meta.url),'utf8'));
 for(const section of ['cafe','house']){const p=menus[section].find(x=>x.name==='Tial Kids');assert.equal(p.productId,'47f9e7fc-7c6f-415d-b67a-534142ec76e6');assert.equal(p.price,450);assert.equal(photoFileMap[p.name],undefined);assert.equal(availability(p,catalog,true).ok,true);}
});

test('both tables describe only the confirmed current accompaniments',()=>{
 for(const p of menus.house.filter(p=>['a1606d63-1b55-47da-915b-e1554bcfc80f','953a9be2-83fd-49cd-92f9-d32d18a70446'].includes(p.productId))){
  for(const text of ['Queijo em cubos','amendoim crocante verde','anéis de cebola','salaminho','pão de alho','azeitonas','biscoitos redondos de água e sal','molho rosé picante','morangos','uvas','torradinhas','peito de peru','tomatinhos'])assert(p.note.includes(text));
  assert(!p.note.includes('Doritos'));assert(!p.note.includes('agridoce'));assert(!/maionese|ketchup/i.test(p.note));
 }
});

test('approved G and P prices preserve IDs and omit quail eggs',()=>{
 const prices={'a1606d63-1b55-47da-915b-e1554bcfc80f':5390,'953a9be2-83fd-49cd-92f9-d32d18a70446':3590};
 const boards=menus.house.filter(p=>p.productId in prices);assert.equal(boards.length,2);assert.equal(boards[0].note,boards[1].note);
 for(const p of boards){assert.equal(p.price,prices[p.productId]);assert(!/ovo|codorna/i.test(p.note));}
});

test('G and P have no image until owner supplies real photos',()=>{
 const boards=menus.house.filter(p=>p.name.startsWith('Tábua 1178'));assert.equal(boards.length,2);
 for(const p of boards){assert.equal(photoFileMap[p.name],undefined);assert.equal(p.photo,null);assert.equal(p.photoStatus,'Foto em atualização');}
});

test('approved brownie has a real active UUID and 1590-cent price',()=>{
 const p=menus.cafe.find(p=>p.productId==='f63c4966-9988-4347-8c77-1a61913f4f99');assert.equal(p.name,'Brownie Meio Amargo com Nutella e Morango');assert.equal(p.price,1590);assert.equal(p.mappingReviewed,true);
 const catalog=JSON.parse(fs.readFileSync(new URL('fixtures/products.json',import.meta.url),'utf8'));assert.equal(availability(p,catalog,true).ok,true);assert.equal(photoFileMap[p.name],'./assets/menu/brownie-nutella-morango-aprovado.webp');
});

test('tea uses the same active database product at 590 cents in Cafeteria only',()=>{
 const p=menus.cafe.find(p=>p.productId==='dfcfa6f2-3cc4-42a0-a254-38c26b8f86c1');assert.equal(p.name,'Chá de Erva-doce');assert.equal(p.price,590);assert.equal(photoFileMap[p.name],'./assets/menu/cha-erva-doce-sache.png');assert(!menus.house.some(x=>x.productId===p.productId));
 const db=JSON.parse(fs.readFileSync(new URL('fixtures/products.json',import.meta.url),'utf8'));const real=db.find(x=>x.id===p.productId);assert.equal(real.category,'CAFÉ • Cafés e Bebidas Quentes');assert.equal(availability(p,db,true).ok,true);
});

test('confirmed drink recipes use Tahiti lime and the stated strawberry ingredients',()=>{
 const items=Object.values(menus).flat();
 const r=items.find(p=>p.productId==='e56b12e0-23b8-46b5-9533-cb2fae3ede78');for(const v of ['Gin Beefeater','suco de limão','gelo','água com gás','seco'])assert(r.note.includes(v));
 const l=items.find(p=>p.productId==='b0d1ba24-9688-4d18-9b39-263e55a2367c');assert(l.note.includes('limão Tahiti'));assert(!l.note.includes('siciliano'));
});

test('official Rickey and approved tea image use exact local assets',()=>{
 assert.equal(photoFileMap['Gin Rickey'],'./assets/menu/gin-rickey-oficial.jpg');assert.equal(photoFileMap['Chá de Erva-doce'],'./assets/menu/cha-erva-doce-sache.png');
});

test('separate teas and strawberry Beefeater use confirmed names, prices and ingredients',()=>{
 const teas=menus.cafe.filter(p=>p.name.startsWith('Chá de '));assert.equal(teas.length,2);assert.notEqual(teas[0].productId,teas[1].productId);for(const p of teas)assert.equal(p.price,590);assert.notEqual(photoFileMap[teas[0].name],photoFileMap[teas[1].name]);
 const p=menus.house.find(p=>p.productId==='add78d8f-6844-41f0-8779-8edc396b2035');assert.equal(p.name,'Gin Beefeater com Morango');assert.equal(p.price,2590);for(const v of ['Gin Beefeater','polpa de morango','xarope de açúcar','hortelã','gelo','água tônica'])assert(p.note.includes(v));assert(!p.note.includes('água com gás'));
 const soft=menus.house.find(p=>p.productId==='49a1f1d3-6944-4286-a2e4-97cffc2dc7a2');assert.notEqual(soft.productId,p.productId);assert(soft.note.includes('água com gás'));
});

test('new empada keeps its own active SKU, official price and photo apart from the existing tortinha',()=>{
 const catalog=JSON.parse(fs.readFileSync(new URL('fixtures/products.json',import.meta.url),'utf8'));
 const item=menus.cafe.find(p=>p.name==='Empada de Frango com Bacon');
 assert.equal(item.productId,'b30b6058-a9bc-4a3b-9d04-d39228c139b7');assert.equal(item.price,790);assert.equal(availability(item,catalog,true).ok,true);
 const old=menus.cafe.find(p=>p.name==='Tortinha de Frango');assert.equal(old.productId,'8abb0c24-242d-4e95-96a1-d79f0c1ccde2');assert.notEqual(item.productId,old.productId);
 assert.equal(photoFileMap[item.name],'./assets/menu/empada-frango-bacon.png');
});

test('all three Del Valle flavours cost 800 cents in both menus without changing Tial Kids',()=>{
 for(const section of Object.values(menus)){
  for(const name of ['Suco de Uva em Lata','Suco de Pêssego em Lata','Suco de Manga em Lata']){const item=section.find(p=>p.name===name);assert.ok(item);assert.equal(item.price,800);assert.equal(item.mappingReviewed,true);}
  assert.equal(section.find(p=>p.name==='Tial Kids').price,450);
 }
});

test('new drinks have distinct real IDs, official prices, explicit categories and photos',()=>{
 const db=JSON.parse(fs.readFileSync(new URL('fixtures/products.json',import.meta.url),'utf8'));
 for(const [name,id,price,category,file] of [
  ['Espresso Tônica','0f4b73f3-55d2-415b-9de8-0074c9fca3d1',1490,'Drinks sem álcool','espresso-tonica.png'],
  ['Berlin Mango','2fca5724-f3bf-429e-9cf4-7639b49cafd4',2390,'Drinks alcoólicos','berlin-mango.png']
 ]){
  const entries=Object.values(menus).flat().filter(p=>p.productId===id);assert.equal(entries.length,1);
  const p=entries[0];assert.equal(p.name,name);assert.equal(p.price,price);assert.equal(p.category,category);
  assert.equal(availability(p,db,true).ok,true);assert.equal(db.filter(x=>x.name===name).length,1);
  assert(photoFileMap[name].endsWith(file));assert(fs.existsSync(new URL('../coffee1178-os-v1.0.1-stable/coffee1178-os-stable/assets/menu/'+file,import.meta.url)));
 }
 const espresso=menus.house.find(p=>p.name==='Espresso Tônica');assert.match(espresso.preparationNote,/extraído quente.*lentamente.*camadas/);
 assert.equal(menus.house.find(p=>p.name==='Berlin Mango').note,'Vodka Absolut, manga, limão, leite condensado e gelo.');
});

test('Mango Tropical is separate from vodka Berlin with approved price and lime/mango-peel garnish',()=>{
 const db=JSON.parse(fs.readFileSync(new URL('fixtures/products.json',import.meta.url),'utf8'));
 const entries=Object.values(menus).flat().filter(p=>p.name==='Mango Tropical');assert.equal(entries.length,1);
 const p=entries[0],berlin=menus.house.find(x=>x.name==='Berlin Mango');
 assert.equal(p.productId,'eb082b9d-1d25-4227-a64a-b43d04c014c5');assert.equal(p.price,1590);assert.equal(p.category,'Drinks sem álcool');
 assert.equal(p.note,'Manga, limão, leite condensado e gelo. Sem álcool.');assert.match(p.preparationNote,/meia-lua de limão.*casca de manga/);
 assert(availability(p,db,true).ok);assert.equal(photoFileMap[p.name],'./assets/menu/mango-tropical.png');
 assert.notEqual(p.productId,berlin.productId);assert.equal(berlin.price,2390);assert.match(berlin.note,/Vodka Absolut/);
 assert.equal(photoFileMap[berlin.name],'./assets/menu/berlin-mango.png');
});

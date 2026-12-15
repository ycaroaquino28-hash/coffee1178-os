import {test} from 'node:test';
import assert from 'node:assert/strict';
await import('../scripts/build-help-catalog.mjs');
const {createHelpHandler,validateAnswer,catalog,instructions,sdkGatewayFallback}=await import('../netlify/functions/menu-help/policy.mjs');
const context={deploy:{context:'deploy-preview'}};
const req=(body,opts={})=>new Request('https://preview.test/.netlify/functions/menu-help',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),...opts});
test('AI uses only shared public catalog; price/name sources are not duplicated',()=>{
 assert.ok(catalog.length>=46);assert.match(instructions,/HORÁRIOS PÚBLICOS/);assert.match(instructions,/O estoque atual NÃO está informado/);
 assert.ok(catalog.some(p=>p.name==='Morango Tropical'&&p.price===1490));
});
test('unapproved production site, foreign origin and invalid/oversize input never reach model',async()=>{
 let calls=0;const handler=createHelpHandler({configured:()=>true,complete:async()=>{calls++;}});
 assert.equal((await handler(req({question:'Oi'}),{deploy:{context:'production'}})).status,404);
 assert.equal((await handler(req({question:'Oi'},{headers:{'Content-Type':'application/json',Origin:'https://evil.test'}}),context)).status,403);
 for(const body of [{question:''},{question:'a'.repeat(401)},{question:'Qual preço?',table_id:'anything'},{question:'Meu email é cliente@example.com'},{question:'WhatsApp 11999999999'}])assert.equal((await handler(req(body),context)).status,400);
 assert.equal(calls,0);
});
test('explicit question calls real completion dependency once and returns validated IDs',async()=>{
 let received;const id=catalog.find(p=>p.name==='Morango Tropical').productId;
 const handler=createHelpHandler({configured:()=>true,complete:async q=>{received=q;return {answer:'Confira esta opção do cardápio.',product_ids:[id]};}});
 const response=await handler(req({question:'Quero um drink sem álcool'}),context);
 assert.equal(received,'Quero um drink sem álcool');assert.equal(response.status,200);assert.deepEqual((await response.json()).product_ids,[id]);assert.equal(response.headers.get('Cache-Control'),'no-store');
});
test('model cannot create unknown IDs/prices or recommend alcohol on explicit alcohol-free question',()=>{
 assert.throws(()=>validateAnswer({answer:'Novo drink',product_ids:['invented']},'drink'));
 const id=catalog.find(p=>p.name==='Gin Rickey').productId;
 assert.deepEqual(validateAnswer({answer:'Veja as opções.',product_ids:[id]},'sem álcool').product_ids,[]);
 assert.doesNotMatch(validateAnswer({answer:'Custa R$ 1,00',product_ids:[]},'preço').answer,/1,00/);
 assert.doesNotMatch(validateAnswer({answer:'São artesanais e disponíveis em estoque.',product_ids:[id]},'café').answer,/artesanais|disponíveis|em estoque/);
});
test('missing credentials or upstream errors are explicit failures, not fake AI answers',async()=>{
 let calls=0;let handler=createHelpHandler({configured:()=>false,complete:async()=>{calls++;}});
 assert.equal((await handler(req({question:'Qual drink combina com petiscos?'}),context)).status,503);assert.equal(calls,0);
 handler=createHelpHandler({configured:()=>true,complete:async()=>{throw Error('secret provider error');}});
 const response=await handler(req({question:'Qual drink combina com petiscos?'}),context);assert.equal(response.status,502);assert.doesNotMatch(await response.text(),/secret/);
});

test('authorized customer production site can answer; unrelated production remains blocked',async()=>{
 const handler=createHelpHandler({configured:()=>true,complete:async()=>({answer:'Confira o cardápio.',product_ids:[]})});
 assert.equal((await handler(req({question:'Horários?'}),{deploy:{context:'production'},site:{id:'fdc1fbfe-1dd7-4ab6-9956-3bedf1ef3987'}})).status,200);
 assert.equal((await handler(req({question:'Horários?'}),{deploy:{context:'production'},site:{id:'operational-site'}})).status,404);
});
test('curated notes reference actual products without duplicate prices or invented recipe origins',async()=>{
 const {helpEditorial}=await import('../coffee1178-os-v1.0.1-stable/coffee1178-os-stable/assets/customer-help-editorial.mjs');
 assert.equal(Object.keys(helpEditorial).length,42);
 for(const [id,note] of Object.entries(helpEditorial)){assert.ok(catalog.some(p=>p.productId===id));assert.ok(note.curiosity&&note.source.startsWith('https://'));assert.ok(!('price' in note));for(const pair of note.pairWith)assert.ok(catalog.some(p=>p.productId===pair));}
 assert.match(instructions,/Nunca mande o cliente procurar o preço/);
});

test('prices in elegant prose are filled by the server from canonical cents, never generated numbers',()=>{
 const id=catalog.find(p=>p.name==='Jamerson Pêssego & Lime').productId;
 const result=validateAnswer({answer:'Sim, temos essa opção por {{preco:'+id+'}}.',product_ids:[id]},'whisky');
 assert.match(result.answer,/29,90/);assert.doesNotMatch(result.answer,/\{\{/);
 assert.throws(()=>validateAnswer({answer:'Custa {{preco:unknown}}.',product_ids:[id]},'whisky'));
});

test('default SDK credentials remain preferred, gateway pair repairs missing provider injection',()=>{
 assert.deepEqual(sdkGatewayFallback('provider-token','gateway-token','https://gateway.test'),{});
 assert.deepEqual(sdkGatewayFallback(undefined,'gateway-token','https://gateway.test'),{apiKey:'gateway-token',baseURL:'https://gateway.test'});
 assert.deepEqual(sdkGatewayFallback(undefined,undefined,undefined),{});
});

test('reviewed starter survives rejected stock phrasing with canonical description, price and optional pairing',()=>{
 const id=catalog.find(p=>p.name==='Jamerson Pêssego & Lime').productId;
 const result=validateAnswer({answer:'Está disponível hoje.',product_ids:[id]},'Tem whisky?');
 assert.match(result.answer,/29,90/);assert.match(result.answer,/pêssego/);assert.match(result.answer,/sugestão/);assert.doesNotMatch(result.answer,/disponível/);
});

test('all catalog items have editorial notes except waters, juices, sodas and boards',async()=>{
 const {helpEditorial,helpEditorialExclusions}=await import('../coffee1178-os-v1.0.1-stable/coffee1178-os-stable/assets/customer-help-editorial.mjs');
 assert.equal(helpEditorialExclusions.length,10);
 for(const item of catalog)assert.equal(Boolean(helpEditorial[item.productId]),!helpEditorialExclusions.includes(item.productId),item.name);
});

test('single product questions keep a concise presentation and canonical price even if model suggests too many accompaniments',()=>{
 const ids=['1a24b80e-fa11-4e8d-a11c-048e953cbde5','b78a24f3-44c5-4ba0-a7b5-c000e8dceffc','beb6a672-52ec-4ca8-a861-0f192970dac4'];
 const result=validateAnswer({answer:'Temos whisky e vários acompanhamentos.',product_ids:ids},'Tem algum drink de whisky?');
 assert.match(result.answer,/29,90/);assert.equal(result.product_ids.length,2);
});

test('an existing accompaniment is not followed by a second recommendation',()=>{
 const ids=['1a24b80e-fa11-4e8d-a11c-048e953cbde5','b78a24f3-44c5-4ba0-a7b5-c000e8dceffc'];
 const result=validateAnswer({answer:'Jamerson Pêssego & Lime. Uma sugestão são as Batatas Crocantes 1178.',product_ids:ids},'Tem whisky?');
 assert.equal(result.product_ids.length,2);assert.match(result.answer,/29,90/);assert.doesNotMatch(result.answer,/Tábua/);
});

test('owner hours use one source, separate monthly House schedule and never require AI credits',async()=>{
 const {publicHours,publicHoursText}=await import('../coffee1178-os-v1.0.1-stable/coffee1178-os-stable/assets/customer-public-hours.mjs');
 assert.deepEqual(publicHours.cafe.slots.map(s=>s.time),['15h às 20h','8h30 às 18h','8h30 às 13h45']);
 assert.equal(publicHours.house.recurrence,'1º sábado de cada mês');assert.equal(publicHours.house.time,'16h às 22h30');
 let calls=0;const handler=createHelpHandler({configured:()=>false,complete:async()=>{calls++;}});
 for(const question of ['Quais são os horários?','Quando acontece o Coffee & House?','Está aberto na segunda?']){
  const response=await handler(req({question}),context);assert.equal(response.status,200);
  const data=await response.json();assert.equal(data.hours,true);assert.equal(data.answer,publicHoursText());assert.deepEqual(data.product_ids,[]);assert.doesNotMatch(data.answer,/fechado|segunda|terça/i);
 }assert.equal(calls,0);
});

test('alcohol-free recommendations accept Espresso Tônica and reject vodka Berlin Mango',()=>{
 const espresso=catalog.find(p=>p.name==='Espresso Tônica').productId;
 const berlin=catalog.find(p=>p.name==='Berlin Mango').productId;
 const mango=catalog.find(p=>p.name==='Mango Tropical').productId;
 assert.deepEqual(validateAnswer({answer:'Veja as opções.',product_ids:[espresso,berlin,mango]},'Quero drinks sem álcool').product_ids,[espresso,mango]);
});

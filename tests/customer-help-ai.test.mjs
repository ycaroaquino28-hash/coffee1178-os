import {test} from 'node:test';
import assert from 'node:assert/strict';
await import('../scripts/build-help-catalog.mjs');
const {createHelpHandler,validateAnswer,catalog,instructions}=await import('../netlify/functions/menu-help/policy.mjs');
const context={deploy:{context:'deploy-preview'}};
const req=(body,opts={})=>new Request('https://preview.test/.netlify/functions/menu-help',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),...opts});
test('AI uses only shared public catalog; price/name sources are not duplicated',()=>{
 assert.ok(catalog.length>=46);assert.match(instructions,/Horários e estoque atual NÃO estão informados/);
 assert.ok(catalog.some(p=>p.name==='Morango Tropical'&&p.price===1490));
});
test('production context, foreign origin and invalid/oversize input never reach model',async()=>{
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
 assert.equal((await handler(req({question:'Horários?'}),context)).status,503);assert.equal(calls,0);
 handler=createHelpHandler({configured:()=>true,complete:async()=>{throw Error('secret provider error');}});
 const response=await handler(req({question:'Horários?'}),context);assert.equal(response.status,502);assert.doesNotMatch(await response.text(),/secret/);
});

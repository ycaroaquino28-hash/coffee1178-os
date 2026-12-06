import test from 'node:test';
import assert from 'node:assert/strict';
import {CustomerSessionRpc} from '../coffee1178-os-v1.0.1-stable/coffee1178-os-stable/assets/customer-session.mjs';
const session=(token='user-token')=>({access_token:token,expires_at:9999999999,user:{id:'customer-1',is_anonymous:true}});
const setup=({initial=session(),refreshed=session('renewed-token'),errors=[]}={})=>{
 const calls=[];let refreshes=0;
 const api=new CustomerSessionRpc({userId:'customer-1',auth:{getSession:async()=>({data:{session:initial}}),refreshSession:async()=>{refreshes++;return {data:{session:refreshed}};}},rpc:(name,args)=>({setHeader:async(header,bearer)=>{calls.push({name,args,header,bearer});return errors.length?errors.shift():{data:{id:'order-1',total_cents:590},error:null};}})});
 return {api,calls,refreshes:()=>refreshes};
};
test('every customer RPC uses the authenticated user bearer explicitly',async()=>{
 const {api,calls}=setup();await api.call('get_customer_menu');assert.equal(calls[0].header,'Authorization');assert.equal(calls[0].bearer,'Bearer user-token');
});
test('missing session is refreshed before any RPC, never sent with public API key',async()=>{
 const {api,calls,refreshes}=setup({initial:null});await api.call('get_customer_orders');assert.equal(refreshes(),1);assert.equal(calls[0].bearer,'Bearer renewed-token');
});
test('expired access token renews before a write',async()=>{
 const initial={...session(),expires_at:1};const {api,calls}=setup({initial});await api.call('create_customer_order',{p_request_key:'same-key'});assert.equal(calls[0].bearer,'Bearer renewed-token');
});
test('401/42501 retries once with same anonymous uid, payload and idempotency key',async()=>{
 const args={p_items:[{product_id:'id',quantity:1}],p_request_key:'same-key',p_expected_total_cents:590};
 const {api,calls,refreshes}=setup({errors:[{error:{code:'42501',message:'permission denied'},status:401},{data:{id:'order-1',total_cents:590}}]});await api.call('create_customer_order',args);
 assert.equal(refreshes(),1);assert.equal(calls.length,2);assert.equal(calls[0].args,args);assert.equal(calls[1].args,args);assert.equal(calls[1].bearer,'Bearer renewed-token');
});
test('persistent authorization denial stops without an endless retry',async()=>{
 const {api,calls}=setup({errors:[{status:401,error:{code:'42501'}},{status:401,error:{code:'42501'}}]});await assert.rejects(()=>api.call('get_customer_menu'),/CUSTOMER_AUTH_REQUIRED/);assert.equal(calls.length,2);
});
test('cannot recover by switching anonymous identity or becoming an operator',async()=>{
 for(const refreshed of [null,{...session(),user:{id:'other',is_anonymous:true}},{...session(),user:{id:'customer-1',is_anonymous:false}}]){
  const {api,calls}=setup({initial:null,refreshed});await assert.rejects(()=>api.call('create_customer_order',{}),/CUSTOMER_AUTH_REQUIRED/);assert.equal(calls.length,0);
 }
});
test('business rejection and uncertain network response are never automatically resubmitted',async()=>{
 const {api,calls,refreshes}=setup({errors:[{error:{code:'P0001',message:'CUSTOMER_SESSION_INVALID'}}]});const result=await api.call('get_customer_menu');assert.equal(result.error.message,'CUSTOMER_SESSION_INVALID');assert.equal(calls.length,1);assert.equal(refreshes(),0);
 const network=setup({errors:[{error:{message:'Failed to fetch'},status:0}]});await network.api.call('create_customer_order',{});assert.equal(network.calls.length,1);
});
test('concurrent expired requests share one session refresh',async()=>{
 const {api,refreshes}=setup({initial:null});await Promise.all([api.call('get_customer_menu'),api.call('get_customer_orders')]);assert.equal(refreshes(),1);
});
test('only the four customer RPCs are allowed',async()=>{
 const {api,calls}=setup();await assert.rejects(()=>api.call('create_order',{}),/CUSTOMER_RPC_NOT_ALLOWED/);assert.equal(calls.length,0);
});

test('permission/session/storage errors are not misreported as internet instability',async()=>{
 const {customerErrorText}=await import('../coffee1178-os-v1.0.1-stable/coffee1178-os-stable/assets/customer-session.mjs');
 assert.match(customerErrorText({code:'42501',message:'permission denied'}),/revalidada/);
 assert.match(customerErrorText({message:'CUSTOMER_AUTH_REQUIRED'}),/Revalidar sessão/);
 assert.match(customerErrorText({name:'QuotaExceededError'}),/salvar/);
 assert.match(customerErrorText({message:'CUSTOMER_SESSION_INVALID'}),/sessão expirou/);
 assert(!customerErrorText({code:'23503',message:'unknown server failure'}).includes('conexão'));
 assert.match(customerErrorText({status:0,message:'Failed to fetch'}),/carrinho foi preservado/);
});

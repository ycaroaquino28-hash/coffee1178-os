"""Model the pinned PostgREST builder's per-request Authorization header in local UI tests."""
import re

def with_authorization(sdk):
    sdk=re.sub(r'\{user:\{',"{access_token:'local-test-customer-token',expires_at:9999999999,user:{",sdk)
    sdk=sdk.replace('export function createClient(', 'function createClientMock(',1)
    return sdk+'''
export function createClient(...args){
 const client=createClientMock(...args),rpc=client.rpc.bind(client);
 let signedSession=null;
 const getSession=client.auth.getSession.bind(client.auth);
 client.auth.getSession=async()=>{const r=await getSession();return signedSession&&r.data?.session?{...r,data:{...r.data,session:signedSession}}:r;};
 if(client.auth.signInAnonymously){const signIn=client.auth.signInAnonymously.bind(client.auth);client.auth.signInAnonymously=async()=>{const r=await signIn();if(r.data?.session)signedSession=r.data.session;return r;};}
 if(client.auth.signOut){const signOut=client.auth.signOut.bind(client.auth);client.auth.signOut=async(...a)=>{const r=await signOut(...a);if(!r.error)signedSession=null;return r;};}
 client.auth.refreshSession=client.auth.refreshSession||(()=>client.auth.getSession());
 client.rpc=(...args)=>{
  let pending;const run=()=>pending||(pending=Promise.resolve(rpc(...args)));
  return {then:(...handlers)=>run().then(...handlers),setHeader:(name,value)=>{
   if(name!=='Authorization'||!value.startsWith('Bearer '))throw Error('Customer bearer header missing');
   return run();
  }};
 };
 return client;
}
'''

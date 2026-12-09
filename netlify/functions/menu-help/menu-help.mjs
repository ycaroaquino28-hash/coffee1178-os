import OpenAI from 'openai';
import {createHelpHandler,instructions,schema} from './policy.mjs';
const env=name=>globalThis.Netlify?.env?.get(name)??process.env[name];
export default createHelpHandler({
 configured:()=>Boolean(env('OPENAI_API_KEY')),
 complete:async question=>{
  // Official SDK consumes runtime-only credentials injected by Netlify AI Gateway.
  const client=new OpenAI({timeout:15000,maxRetries:0});
  const result=await client.chat.completions.create({
   model:'gpt-4.1-mini',max_completion_tokens:420,
   messages:[{role:'system',content:instructions},{role:'user',content:question}],
   response_format:{type:'json_schema',json_schema:{name:'coffee_menu_help',strict:true,schema}}
  });
  return JSON.parse(result.choices[0].message.content);
 }
});
export const config={rateLimit:{action:'rate_limit',aggregateBy:['ip','domain'],windowSize:60,windowLimit:6}};

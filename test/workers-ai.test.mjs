import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runWorkersAI,workersAIProfile} from '../worker/workers-ai.mjs';
import {validateProviderSetting,configuredProviders} from '../worker/provider-config.mjs';

test('configured Workers AI chat uses supported message format and keeps history',async()=>{
 let call;
 const env={WORKERS_AI_MODEL:'@cf/google/gemma-4-26b-a4b-it',AI:{run:async(model,input)=>{call={model,input};return {response:'Hello!',usage:{total_tokens:7}}}}};
 assert.equal(workersAIProfile(env).available,true);
 const out=await runWorkersAI(env,{message:'Hi',history:[{role:'user',content:'Earlier'},{role:'assistant',content:'Reply'}],options:{search:true}});
 assert.equal(call.model,env.WORKERS_AI_MODEL);
 assert.deepEqual(call.input.messages.slice(1),[{role:'user',content:'Earlier'},{role:'assistant',content:'Reply'},{role:'user',content:'Hi'}]);
 assert.equal(out.text,'Hello!');assert.deepEqual(out.citations,[]);
 assert.match(call.input.messages[0].content,/Do not claim access to live search/);
});

test('owner can change or disable model and unsupported attachments are not silently dropped',async()=>{
 assert(validateProviderSetting('providers.workers_ai.model','@cf/meta/example'));
 assert(!validateProviderSetting('providers.workers_ai.model','https://example.com'));
 assert(validateProviderSetting('providers.workers_ai.enabled',false));
 const env={WORKERS_AI_MODEL:'@cf/google/gemma-4-26b-a4b-it',AI:{run:async()=>({response:'ok'})},DB:{prepare:()=>({bind:()=>({all:async()=>({results:[{key:'providers.workers_ai.model',value:JSON.stringify('@cf/meta/example')}]})})})}};
 assert.equal((await configuredProviders(env)).WORKERS_AI_MODEL,'@cf/meta/example');
 await assert.rejects(runWorkersAI(env,{message:'read',attachments:[{mimeType:'application/pdf',dataBase64:'YWJj'}]}),{status:422});
 assert.equal(workersAIProfile({...env,WORKERS_AI_ENABLED:'false'}).available,false);
});

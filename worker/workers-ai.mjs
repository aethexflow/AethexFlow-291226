import {HydrogenError} from './hydrogen.mjs';

const validModel = model => /^@(?:cf|hf)\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(model || '');
export function workersAIProfile(env) {
 const model = env.WORKERS_AI_MODEL || '';
 return {id:'workers-ai',label:'Workers AI',description:'Owner-configured Cloudflare Workers AI model',available:env.WORKERS_AI_ENABLED !== 'false' && typeof env.AI?.run === 'function' && validModel(model),model,capabilities:['chat','vision','json-output']};
}
export async function runWorkersAI(env, params) {
 const profile = workersAIProfile(env);
 if (!profile.available) throw new HydrogenError(503,'Workers AI model is not configured or enabled.');
 if (typeof params.message !== 'string' || !params.message.trim()) throw new HydrogenError(400,'Message required');
 const content = [{type:'text',text:params.message}];
 for (const a of params.attachments || []) {
  if (a.textContent) content.push({type:'text',text:'[Attachment: '+String(a.name || 'file').replace(/[\r\n]/g,' ')+']\n'+a.textContent});
  if (a.dataBase64) {
   const mime=String(a.mimeType || '').toLowerCase();
   const data=String(a.dataBase64).replace(/^data:[^,]+,/,'');
   if (!/^image\/(jpeg|png|webp)$/.test(mime)) throw new HydrogenError(422,'This model cannot process that attachment directly; use a supported provider or extracted text.');
   if (!/^[A-Za-z0-9+/]*={0,2}$/.test(data) || data.length % 4) throw new HydrogenError(400,'Invalid attachment encoding');
   content.push({type:'image_url',image_url:{url:'data:'+mime+';base64,'+data}});
  }
 }
 const history=(params.history || []).filter(x=>x && ['user','assistant'].includes(x.role) && typeof x.content==='string').map(x=>({role:x.role,content:x.content}));
 const messages=[{role:'system',content:(params.system || 'You are Aethi, an accurate workspace assistant.')+' Do not claim access to live search or external tools unless provided with evidence.'},...history,{role:'user',content:content.length===1 ? params.message : content}];
 const request={messages};
 const options=params.options || {};
 if(options.temperature!==undefined) {const n=Number(options.temperature);if(!Number.isFinite(n)||n<0||n>2)throw new HydrogenError(400,'Invalid temperature');request.temperature=n;}
 if(options.maxOutputTokens!==undefined&&options.maxOutputTokens!=='') {const n=Number(options.maxOutputTokens);if(!Number.isSafeInteger(n)||n<1)throw new HydrogenError(400,'Invalid output token count');request.max_tokens=n;}
 if(params.planSchema || options.json) request.response_format={type:'json_object'};
 let response;
 try {response=await env.AI.run(profile.model,request);} catch {throw new HydrogenError(502,'Workers AI request failed. Check model availability and account quota.');}
 const data=response?.result || response;
 const text=typeof data?.response==='string'?data.response:typeof data?.choices?.[0]?.message?.content==='string'?data.choices[0].message.content:'';
 if(!text.trim()) throw new HydrogenError(502,'Workers AI returned no answer.');
 if(params.planSchema || options.json) {try {JSON.parse(text);} catch {throw new HydrogenError(502,'Model returned invalid JSON');}}
 return {text,engine:'workers-ai',model:profile.model,usage:data?.usage || null,citations:[],urlContext:[],toolResults:[]};
}

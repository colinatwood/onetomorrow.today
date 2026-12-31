import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const code = await readFile(new URL('../workers/representative-sender.js',import.meta.url),'utf8');
const {onRequest} = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
const origin = 'https://onetomorrow.today';
const url = origin + '/api/representative-send';
const accepted=[];
const limits=[];
const env = {
  MAIL_ENABLED:'true', MAIL_PREVIEW_OFF_ACK:'true', MAIL_FROM:'updates@onetomorrow.today',
  SITE_ORIGIN:origin, TURNSTILE_SITE_KEY:'public-test-key',
  TURNSTILE_SECRET:'not-real-test-secret', MAIL_RECIPIENTS:'office@example.gov',
  EMAIL:{send:async msg=>{accepted.push(msg); return {messageId:'test-message-123'};}},
  SEND_LIMITER:{limit:async args=>{limits.push(args);return {success:true};}}
};
function get(target=url){return new Request(target);}
function post(body,options={}){
  return new Request(options.url || url,{
    method:'POST',
    headers:{origin:options.origin || origin,'content-type':options.contentType || 'application/json','cf-connecting-ip':'192.0.2.1'},
    body:typeof body==='string'?body:JSON.stringify(body)
  });
}
const message={to:'office@example.gov',replyTo:'visitor@example.org',subject:'Public question',message:'A message',token:'sample-token'};
const proxyCode = await readFile(new URL('../functions/api/representative-send.js',import.meta.url),'utf8');
const proxy = await import('data:text/javascript;base64,' + Buffer.from(proxyCode).toString('base64'));
const directRequest = get();
let proxyResponse = await proxy.onRequest({request:directRequest,env:{}});
assert.equal(proxyResponse.status,503);
assert.equal((await proxyResponse.json()).enabled,false);
const unreadableProxyRequest={method:'POST',get body(){throw Error('unconfigured proxy must not read body');}};
assert.equal((await proxy.onRequest({request:unreadableProxyRequest,env:{}})).status,503);
let forwarded = false;
const accidentalBinding={REPRESENTATIVE_SENDER:{fetch:()=>{forwarded=true;throw Error('must never forward');}}};
for(const request of [directRequest,unreadableProxyRequest]){
  proxyResponse=await proxy.onRequest({request,env:accidentalBinding});
  assert.equal(proxyResponse.status,503);
  assert.equal((await proxyResponse.json()).enabled,false);
  assert.equal(proxyResponse.headers.get('cache-control'),'no-store');
}
assert.equal(forwarded,false);
assert.equal((await proxy.onRequest({request:{method:'PUT'},env:accidentalBinding})).status,405);
const originalFetch=globalThis.fetch;
let mode='success';
globalThis.fetch=async (target,options)=>{
  assert.equal(target,'https://challenges.cloudflare.com/turnstile/v0/siteverify');
  const body=JSON.parse(options.body);
  assert.equal(body.response,'sample-token');
  if(mode==='error') throw Error('test');
  return new Response(JSON.stringify({success:['success','wrong-host','wrong-action'].includes(mode),hostname:mode==='wrong-host'?'elsewhere.example':'onetomorrow.today',action:mode==='wrong-action'?'another_action':'representative_send'}),{status:200});
};
try {
  let res=await onRequest({request:get(),env:{}});
  assert.equal(res.status,503);
  assert.equal((await res.json()).enabled,false);
  assert.equal(res.headers.get('cache-control'),'no-store');
  const unreadable={method:'POST', get body(){throw new Error('disabled service must not read the body');}};
  assert.equal((await onRequest({request:unreadable,env:{}})).status,503);
  const unavailable=await onRequest({request:post(message),env:{...env,MAIL_ENABLED:'false'}});
  assert.equal(unavailable.status,503);
  assert.equal(limits.length,0);
  assert.equal((await onRequest({request:post(message),env:{...env,MAIL_PREVIEW_OFF_ACK:'false'}})).status,503);
  res=await onRequest({request:get(),env});
  assert.equal(res.status,200);
  assert.deepEqual((await res.json()).recipients,['office@example.gov']);
  assert.equal((await onRequest({request:get('https://www.onetomorrow.today/api/representative-send'),env})).status,503);
  assert.equal((await onRequest({request:post(message,{origin:'https://untrusted.example'}),env})).status,403);
  assert.equal((await onRequest({request:post(message,{contentType:'text/plain'}),env})).status,415);
  assert.equal((await onRequest({request:post(message,{contentType:'application/json-evil'}),env})).status,415);
  assert.equal((await onRequest({request:post({...message,to:'other@example.gov'}),env})).status,400);
  assert.equal((await onRequest({request:post({...message,subject:'A\nBcc: example@example.org'}),env})).status,400);
  assert.equal((await onRequest({request:post({...message,replyTo:'bad\r\n@example.org'}),env})).status,400);
  assert.equal((await onRequest({request:post('x'.repeat(17000)),env})).status,400);
  mode='failed';
  assert.equal((await onRequest({request:post(message),env})).status,403);
  mode='wrong-host';
  assert.equal((await onRequest({request:post(message),env})).status,403);
  mode='wrong-action';
  assert.equal((await onRequest({request:post(message),env})).status,403);
  mode='error';
  assert.equal((await onRequest({request:post(message),env})).status,503);
  mode='success';
  const alternateOrigin={...env,SITE_ORIGIN:'https://www.onetomorrow.today'};
  assert.equal((await onRequest({request:post(message,{url:'https://www.onetomorrow.today/api/representative-send',origin:'https://www.onetomorrow.today'}),env:alternateOrigin})).status,403);
  assert.equal((await onRequest({request:post(message),env:{...env,SEND_LIMITER:{limit:async()=>({success:false})}}})).status,429);
  assert.equal((await onRequest({request:post(message),env:{...env,SEND_LIMITER:{limit:async()=>{throw Error('unavailable');}}}})).status,503);
  res=await onRequest({request:post(message),env});
  assert.equal(res.status,202);
  const responseData=await res.json();
  assert.equal(responseData.accepted,true);
  assert.equal(responseData.reference,'test-message-123');
  assert.doesNotMatch(JSON.stringify(responseData),/visitor@example.org|A message/);
  assert.equal(accepted.length,1);
  assert.equal(accepted[0].from,'updates@onetomorrow.today');
  assert.equal(accepted[0].replyTo,'visitor@example.org');
  assert.match(accepted[0].text,/not been independently verified/);
  assert.equal((await onRequest({request:post(message),env:{...env,EMAIL:{send:async()=>{throw Error('failure');}}}})).status,502);
  assert.equal(accepted.length,1);
  console.log('Direct sender fail-closed, origin, recipient, rate and verification checks passed.');
} finally {globalThis.fetch=originalFetch;}

import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=(await readFile(new URL('../functions/api/join.js',import.meta.url),'utf8')).replace('"./join-validation.mjs"',JSON.stringify(new URL('../functions/api/join-validation.mjs',import.meta.url).href));
const {onRequestPost}=await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const env={RESEND_API_KEY:'test-only',JOIN_FROM:'test@example.invalid'};
const valid={email:'person@example.invalid',contactConsent:'yes',website:''};
let calls=0;const old=globalThis.fetch;
globalThis.fetch=async(url,options)=>{calls++;const mail=JSON.parse(options.body);assert.equal(mail.reply_to,valid.email);assert.ok(!mail.text.includes('Name:'));assert.ok(!mail.text.includes('Region:'));assert.match(mail.text,/not consent to receive updates/);return new Response('{}',{status:200});};
const post=(body,headers={})=>onRequestPost({env,request:new Request('https://onetomorrow.today/api/join',{method:'POST',headers:{accept:'application/json','content-type':'application/json',...headers},body})});
try{
 for(const body of ['null','[]','true','{broken'])assert.equal((await post(body)).status,400);
 assert.equal((await post(JSON.stringify(valid),{origin:'https://untrusted.example'})).status,403);
 assert.equal((await post('x'.repeat(13000))).status,413);
 assert.equal((await post('text',{'content-type':'text/plain'})).status,415);
 assert.equal((await post(JSON.stringify({...valid,name:'extra'}))).status,400);
 assert.equal((await post(JSON.stringify({...valid,contactConsent:''}))).status,400);
 assert.equal((await post(JSON.stringify({...valid,website:'spam'}))).status,200);
 assert.equal(calls,0);
 const response=await post(JSON.stringify(valid));assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');assert.match((await response.json()).reference,/^OT-\d{8}-[A-F0-9]{8}$/);
 const native=await post(new URLSearchParams(valid),{accept:'text/html','content-type':'application/x-www-form-urlencoded'});assert.equal(native.status,200);const html=await native.text();assert.match(html,/Request accepted/);assert.match(html,/Inbox delivery is not confirmed/);assert.ok(!html.includes(valid.email));assert.equal(native.headers.get('cache-control'),'no-store');assert.equal(calls,2);
 const www=await post(JSON.stringify(valid),{origin:'https://www.onetomorrow.today'});assert.equal(www.status,200);assert.equal(calls,3);
 const nativeError=await post(new URLSearchParams({...valid,contactConsent:''}),{accept:'text/html','content-type':'application/x-www-form-urlencoded'});assert.equal(nativeError.status,400);assert.match(await nativeError.text(),/Request not sent/);
 const duplicate=new URLSearchParams(valid);duplicate.append('email','second@example.invalid');assert.equal((await post(duplicate,{'content-type':'application/x-www-form-urlencoded'})).status,400);
 globalThis.fetch=async()=>new Response('{}',{status:429});assert.equal((await post(JSON.stringify(valid))).status,502);
 console.log('Reply endpoint tests passed (no real email sent).');
}finally{globalThis.fetch=old;}

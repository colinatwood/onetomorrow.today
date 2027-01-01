import assert from 'node:assert/strict';
import {contract,run,check,pagePaths} from './monitor-production.mjs';

const security={
 'content-type':'text/html;charset=UTF-8',
 'content-security-policy':"default-src 'self'; script-src 'self' https://challenges.cloudflare.com; connect-src 'self' https://challenges.cloudflare.com; frame-ancestors 'none'; object-src 'none'; form-action 'self'",
 'x-content-type-options':'nosniff','strict-transport-security':'max-age=31536000'
};
const html='<link rel="canonical" href="https://onetomorrow.today/"><main id="main"><h1>OneTomorrow</h1></main>';
let reads=0;
const mock = async (url, opts)=>{
 assert.equal(new URL(url).origin,'https://onetomorrow.today');
 assert(['GET','HEAD'].includes(opts.method));assert.equal(opts.redirect,'manual');assert.equal(opts.body,undefined);
 const {pathname,searchParams}=new URL(url);
 if(searchParams.size){assert.equal(searchParams.get('healthcheck'),'2026-12-29');assert.equal(searchParams.size,1);}
 const p=contract.find(x=>x.path===pathname&&x.method===opts.method&&Boolean(x.fresh)===Boolean(searchParams.size));
 assert(p); reads++;
 if(p.kind==='internal') return new Response(null,{status:404});
 if(p.kind==='page')return new Response(html,{status:200,headers:security});
 if(p.kind==='asset')return Response.json({records:[{id:'test'}]});
 const headers={'content-type':p.type,'cache-control':'no-store'};
 return new Response(p.type==='application/json'?JSON.stringify({error:p.message,enabled:false}):'The reply form has been retired.',{status:p.status,headers});
};
assert.equal(pagePaths.length,29);
const rows=await run({fetcher:mock,stamp:'2026-12-29'});
assert.equal(rows.length,46);assert.equal(reads,46);assert(rows.every(x=>x.ok),JSON.stringify(rows));
const page=contract.find(x=>x.kind==='page');
const internal=contract.find(x=>x.kind==='internal');
const disabled=contract.find(x=>x.path==='/api/representative-send');
const response=(body=html,headers=security,status=200)=>new Response(body,{headers,status});
await assert.rejects(check(page,{fetcher:async()=>response(html+'<script src="https://static.cloudflareinsights.com/beacon.min.js"></script>')}),/analytics beacon/);
await assert.rejects(check(page,{fetcher:async()=>response(html,{...security,'content-security-policy':security['content-security-policy'].replace("script-src 'self'","script-src 'self' 'unsafe-inline'")})}),/Content-Security-Policy/);
await assert.rejects(check(page,{fetcher:async()=>response('<h1>Bot check</h1>')}),/landmarks/);
await assert.rejects(check(page,{fetcher:async()=>response(html,{...security,'content-security-policy':security['content-security-policy']+"; script-src-elem https://static.cloudflareinsights.com"})}),/Content-Security-Policy/);
await assert.rejects(check(page,{fetcher:async()=>response(null,{},302)}),/received 302/);
let canceled=false;
const sensitive=new ReadableStream({cancel(){canceled=true;}});
await assert.rejects(check(internal,{fetcher:async()=>new Response(sensitive,{status:200})}),/received 200/);
assert(canceled,'unexpected source exposure must cancel body without inspecting it');
await assert.rejects(check(disabled,{fetcher:async()=>Response.json({enabled:true,error:disabled.message},{status:503,headers:{'cache-control':'no-store'}})}),/disabled-service marker/);
await assert.rejects(check(disabled,{fetcher:async()=>Response.json({enabled:false,error:disabled.message},{status:503})}),/no-store/);
const mixed=await run({probes:[page,disabled],fetcher:async url=>new URL(url).pathname===page.path?response():Promise.reject(Error('simulated network failure'))});
assert(mixed[0].ok);assert(!mixed[1].ok);
// Provider-marked challenges must be unresolved even if the status matches
// the expected status (200 page, 404 private source, 503 disabled endpoint).
for(const [probe,status,marker,classification] of [
 [page,403,'challenge','challenge'],[page,200,'challenge','challenge'],
 [internal,404,'challenge','challenge'],[disabled,503,'challenge','challenge'],
 [page,403,null,'access_denied'],[page,403,'unrecognized','access_denied'],
 [page,429,null,'rate_limited']
]){
 let canceled=false,reads=0;
 const stream=new ReadableStream({pull(){reads++;},cancel(){canceled=true;}},{highWaterMark:0});
 const headers=marker?{'cf-mitigated':marker}:{};
 const [result]=await run({probes:[probe],fetcher:async()=>new Response(stream,{status,headers})});
 assert.equal(result.ok,false); assert.equal(result.classification,classification);
 assert(canceled,'unverified response must be canceled without inspecting body');assert.equal(reads,0);
}
const [wrong]=await run({probes:[internal],fetcher:async()=>new Response(null,{status:200})});
assert.equal(wrong.classification,'failed','unexpected source exposure remains a contract failure');
console.log('Production monitor contracts passed (46 synthetic read-only probes and negative cases, including seven access-limited cases).');

// Whole-service test with synthetic requests and an in-memory transactional
// adapter. It is not an HTTP server, Cloudflare runtime or deployed service.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
async function load(path){const src=await readFile(new URL(path,import.meta.url),'utf8');return import(`data:text/javascript;base64,${Buffer.from(src).toString('base64')}`);}
const globalPolicy=await load('../workers/global-activity-policy.js');
const sharePolicy=await load('../workers/share-aggregate-policy.js');
const capabilities=await load('../workers/share-capabilities-prototype.js');
const {createActivityGateway}=await load('../workers/activity-gateway-prototype.js');
const {createActivityOrchestrator}=await load('../workers/activity-orchestrator-prototype.js');
const {createShareRegistry}=await load('../workers/share-registry-prototype.js');
const {createCloudflareAggregateTransactions}=await load('../workers/cloudflare-aggregate-adapter-prototype.js');
const {createGlobalActivityStore}=await load('../workers/global-activity-store.js');
const {createVisitCoordinator}=await load('../workers/activity-coordination-prototype.js');
const unreadable=new Proxy({},{get(){throw Error('disabled path inspected request');}});
const disabled=createActivityOrchestrator({createGateway:createActivityGateway});
assert.equal((await disabled(unreadable)).status,503);
const misconfigured=createActivityOrchestrator({enabled:true,origin:'https://bad.example',createGateway:createActivityGateway});
assert.equal((await misconfigured(unreadable)).status,503);

let data=new Map(),queue=Promise.resolve(),now=100,allowed=true;
const storage={transaction(fn){
  const run=queue.then(async()=>{
    const pending=new Map([...data].map(([key,value])=>[key,structuredClone(value)]));
    const tx={get:async key=>pending.has(key)?structuredClone(pending.get(key)):undefined,
      put:async (key,value)=>{pending.set(key,structuredClone(value));},delete:async key=>pending.delete(key)};
    const result=await fn(tx);data=pending;return result;
  });
  queue=run.catch(()=>{});return run;
}};
const clock=()=>now, origin='https://onetomorrow.today', start=100, end=start+30*86400000;
const isEligiblePath=path=>path==='/today';
const common={origin,storage,capabilities,globalPolicy,sharePolicy,cryptoImpl:webcrypto,clock,isEligiblePath,admit:async()=>allowed,
  createGateway:createActivityGateway,createRegistry:createShareRegistry,createTransactions:createCloudflareAggregateTransactions,
  createGlobalStore:createGlobalActivityStore,createCoordinator:createVisitCoordinator};
const service=createActivityOrchestrator({...common,enabled:true});
const transact=linkRecordId=>createCloudflareAggregateTransactions({storage,globalPolicy,sharePolicy,clock,linkRecordId});
const store=createGlobalActivityStore({transact:transact(null),policy:globalPolicy,clock});
// Provisioning is a trusted test operation; there is no public provisioning route.
await store.open(start,end);
const post=(path,body,country)=>{
  const request=new Request(origin+path,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)});
  if(country)Object.defineProperty(request,'cf',{value:{country}});
  return request;
};
const blocked=post('/api/global-activity',{consent:true});allowed=false;
assert.equal((await service(blocked)).status,503);assert.equal(blocked.bodyUsed,false);allowed=true;
assert.equal((await service(post('/api/global-activity',{consent:false}))).status,400);
assert.equal((await service(post('/api/share-impact',{token:'s'.repeat(43),country:'US'}))).status,400);
assert.equal(data.get('aggregate:global').visits,0);

let response=await service(post('/api/share-create',{destination:'/today'}));
assert.equal(response.status,201);assert.equal(response.headers.get('cache-control'),'no-store');
const links=await response.json();
const share=new URLSearchParams(new URL(links.shareLink).hash.slice(1)).get('ot-share');
const manager=new URLSearchParams(new URL(links.managementLink).hash.slice(1)).get('ot-manage');
assert.equal(JSON.stringify([...data]).includes(share),false);assert.equal(JSON.stringify([...data]).includes(manager),false);
const registry=createShareRegistry({storage,capabilities,sharePolicy,cryptoImpl:webcrypto,clock,isEligiblePath});
const id=await registry.resolveShare(share);assert.ok(id);
assert.equal((await service(post('/api/share-impact',{token:'z'.repeat(43)},'US'))).status,503);
assert.equal((await service(post('/api/link-reach',{action:'view',capability:share}))).status,503);
assert.equal((await service(post('/api/link-reach',{action:'view',capability:manager}))).status,503);
const requests=[];
for(let i=0;i<20;i++)requests.push(service(post('/api/share-impact',{token:share},i<10?'US':'CA')));
for(let i=0;i<10;i++)requests.push(service(post('/api/global-activity',{consent:true})));
const responses=await Promise.all(requests);assert.ok(responses.every(r=>r.status===202));
assert.equal(data.get('aggregate:global').visits,30);assert.equal(data.get('aggregate:global').sharedVisits,20);
assert.equal(data.get('aggregate:link:'+id).total,20);
assert.equal((await service(new Request(origin+'/api/global-activity'))).status,503,'open period is not published');
now=end;
await store.close();
await storage.transaction(async tx=>{
  const key='aggregate:link:'+id;
  await tx.put(key,sharePolicy.closeAggregate(await tx.get(key),now));
});
response=await service(new Request(origin+'/api/global-activity'));
assert.equal(response.status,200);
assert.deepEqual(await response.json(),{status:'closed',start,end,visits:30,sharedVisits:20,acceptedEmails:null});
response=await service(post('/api/link-reach',{action:'view',capability:manager}));
assert.equal(response.status,200);assert.deepEqual(await response.json(),{status:'ready',optedInVisits:20,countries:{US:10,CA:10}});
response=await service(post('/api/link-reach',{action:'delete',capability:manager}));
assert.deepEqual(await response.json(),{status:'primary-delete-requested'});
assert.equal((await service(post('/api/link-reach',{action:'view',capability:manager}))).status,503);
assert.equal((await store.report()).visits,30,'combined global count remains after link removal');
assert.equal([...data.keys()].some(key=>key.includes(id)),false);
assert.equal(JSON.stringify([...data]).includes(manager),false);
console.log('Activity orchestrator: disabled default, validated requests, coordinated counts and private retirement passed in memory.');

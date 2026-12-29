// Local-only test. No deployment, API keys, network bindings or real requests.
// Run from this directory with npm ci --ignore-scripts and npm test.
import assert from 'node:assert/strict';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {readFile,readdir,mkdtemp,rm} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';

const here=dirname(fileURLToPath(import.meta.url));
const sourceDir=resolve(join(here,'../../workers'));
const configPath=resolve(sourceDir,'../wrangler.activity-preview.toml');
const config=await readFile(configPath,'utf8');
assert.match(config,/^workers_dev = false$/m);
assert.match(config,/^preview_urls = false$/m);
assert.match(config,/^new_sqlite_classes = \["ActivityPreview"\]$/m);
assert.doesNotMatch(config,/^routes?\s*=/m);
const compat=config.match(/^compatibility_date = "([\d-]+)"$/m)?.[1];
assert.ok(compat);
const files=(await readdir(sourceDir)).sort().filter(f=>/\.(js|mjs)$/.test(f));
assert.ok(files.includes('activity-preview.mjs'));
const modules=[];
for(const file of ['activity-preview.mjs',...files.filter(f=>f!=='activity-preview.mjs')]){
  modules.push({type:'ESModule',path:file,contents:await readFile(join(sourceDir,file),'utf8')});
}
// The exact production-source entrypoint is tested in its own Worker. The
// separate test-only module subclasses the object solely to inspect persistence
// and inject failure. It has no network endpoint and must never be deployed.
const probeSource=`
import {ActivityPreview} from './activity-preview.mjs';
import {createCloudflareAggregateTransactions} from './cloudflare-aggregate-adapter-prototype.js';
import * as globalPolicy from './global-activity-policy.js';
import * as sharePolicy from './share-aggregate-policy.js';
import * as capabilities from './share-capabilities-prototype.js';
import {createActivityGateway} from './activity-gateway-prototype.js';
import {createActivityOrchestrator} from './activity-orchestrator-prototype.js';
import {createShareRegistry} from './share-registry-prototype.js';
import {createGlobalActivityStore} from './global-activity-store.js';
import {createVisitCoordinator} from './activity-coordination-prototype.js';
const CHECK='synthetic-sentinel';
const equal=(v,w)=>{if(v!==w)throw Error('Local runtime assertion failed')};
export default {fetch(){return new Response(null,{status:503,headers:{'cache-control':'no-store'}})}};
export class Probe extends ActivityPreview {
  async seed() {
    await this.ctx.storage.put(CHECK,'synthetic-only');
    return 'seeded';
  }
  async inspect() {
    const rows=await this.ctx.storage.list();
    return rows.size===1&&rows.get(CHECK)==='synthetic-only';
  }
  async policyEdges() {
    const storage=this.ctx.storage;
    equal((await storage.list()).size,0);
    const start=100,day=86400000,end=start+30*day;
    let now=start;let allow=true;
    const clock=()=>now,origin='https://onetomorrow.today',isEligiblePath=path=>path==='/today';
    const service=createActivityOrchestrator({enabled:true,origin,storage,capabilities,globalPolicy,sharePolicy,cryptoImpl:crypto,
      clock,isEligiblePath,admit:async()=>allow,createGateway:createActivityGateway,createRegistry:createShareRegistry,
      createTransactions:createCloudflareAggregateTransactions,createGlobalStore:createGlobalActivityStore,createCoordinator:createVisitCoordinator});
    const store=createGlobalActivityStore({transact:createCloudflareAggregateTransactions({storage,globalPolicy,sharePolicy,clock}),policy:globalPolicy,clock});
    const post=(path,body,requestOrigin=origin)=>service(new Request(origin+path,{method:'POST',headers:{origin:requestOrigin,'content-type':'application/json'},body:JSON.stringify(body)}));
    await store.open(start,end);
    allow=false;equal((await post('/api/global-activity',{consent:true})).status,503);allow=true;
    equal((await post('/api/global-activity',{consent:true},'https://invalid.example')).status,400);
    equal((await post('/api/global-activity',{consent:false})).status,400);
    equal((await storage.get('aggregate:global')).visits,0);
    const created=await post('/api/share-create',{destination:'/today'});
    equal(created.status,201);
    const links=await created.json();
    const share=new URLSearchParams(new URL(links.shareLink).hash.slice(1)).get('ot-share');
    const manage=new URLSearchParams(new URL(links.managementLink).hash.slice(1)).get('ot-manage');
    equal(typeof share,'string');equal(typeof manage,'string');
    const serialized=JSON.stringify([...await storage.list()]);
    equal(serialized.includes(share),false);equal(serialized.includes(manage),false);
    equal((await post('/api/link-reach',{action:'view',capability:share})).status,503);
    // This explicitly records the expected gap: identical request body can
    // be accepted twice. The prototype lacks server-side replay protection.
    equal((await post('/api/share-impact',{token:share})).status,202);
    equal((await post('/api/share-impact',{token:share})).status,202);
    equal((await storage.get('aggregate:global')).visits,2);
    const registry=createShareRegistry({storage,capabilities,sharePolicy,cryptoImpl:crypto,clock,isEligiblePath});
    const id=await registry.resolveShare(share);const key='aggregate:link:'+id;
    equal((await storage.get(key)).total,2);
    equal((await service(new Request(origin+'/api/global-activity'))).status,503);
    now=end;
    await store.close();
    await storage.transaction(async tx=>tx.put(key,sharePolicy.closeAggregate(await tx.get(key),now)));
    const global=await (await service(new Request(origin+'/api/global-activity'))).json();
    equal(global.visits,null);equal(global.sharedVisits,null);equal(global.acceptedEmails,null);
    const reach=await post('/api/link-reach',{action:'view',capability:manage});
    equal(reach.status,200);const link=await reach.json();equal(link.optedInVisits,null);equal(link.countries,null);
    equal((await post('/api/share-impact',{token:share})).status,503);
    now=start+90*day;
    equal((await post('/api/link-reach',{action:'view',capability:manage})).status,503);
    equal((await post('/api/link-reach',{action:'delete',capability:manage})).status,200);
    await store.retire();equal((await storage.list()).size,0);
    return 'policy-edges-passed-replay-gap-confirmed';
  }
  async rollback() {
    // Test actual runtime rollback using the same adapter functions responsible
    // for both global and per-link aggregate state.
    const st=this.ctx.storage;
    const clock=()=>100;
    const linkId='A'.repeat(43);
    const key='aggregate:link:'+linkId;
    const start=100,end=start+30*86400000;
    const current=globalPolicy.createPeriod(start,end);
    const share=sharePolicy.emptyAggregate(start);
    await st.put('aggregate:global',current);
    await st.put(key,share);
    const store={transaction:fn=>st.transaction(async tx=>fn({
      get:k=>tx.get(k),delete:k=>tx.delete(k),async put(k,v){
        if(k===key)throw Error('injected second-write failure');
        await tx.put(k,v);
      }
    }))};
    const transact=createCloudflareAggregateTransactions({storage:store,globalPolicy,sharePolicy,clock,linkRecordId:linkId});
    let failed=false;
    try{
      await transact(async tx=>{
        await tx.replaceGlobal(globalPolicy.recordVisit(await tx.readGlobal(),clock(),true,true));
        await tx.replaceShared(sharePolicy.addOptedInVisit(await tx.readShared(),'unknown',clock()));
      });
    }catch(e){ if(!String(e).includes('injected second-write failure'))throw e; failed=true; }
    equal(failed,true);
    equal(JSON.stringify(await st.get('aggregate:global')),JSON.stringify(current));
    equal(JSON.stringify(await st.get(key)),JSON.stringify(share));
    await st.delete('aggregate:global');await st.delete(key);
    equal((await st.list()).size,0);
    return 'rollback-passed';
  }
}
`;
const probeModules=[{type:'ESModule',path:'local-probe.mjs',contents:probeSource},...modules];
const persistence=await mkdtemp(join(tmpdir(),'onetomorrow-synthetic-runtime-'));
const paths=['/','/api/global-activity','/api/share-impact','/api/link-reach','/api/share-create','/runSyntheticCheck'];
const assertDisabled=async res=>{
  assert.equal(res.status,503);
  assert.equal(res.headers.get('cache-control'),'no-store');
  assert.deepEqual(await res.json(),{error:'Activity service unavailable.'});
};
let blockedNetwork=0, mf;
function start(){
 const options=convertV4MiniflareOptions({host:'127.0.0.1',port:0,cf:false,logRequests:false,
   telemetry:{enabled:false},resourcePersistencePath:persistence,workers:[
    {name:'onetomorrow-exact-local',modules,modulesRoot:here,compatibilityDate:compat,
     durableObjects:{ACTIVITY_PREVIEW:{className:'ActivityPreview',useSQLite:true}},
     outboundService:()=>{blockedNetwork++;return new Response(null,{status:503});}},
    {name:'onetomorrow-probe-local',modules:probeModules,modulesRoot:here,compatibilityDate:compat,
     durableObjects:{PROBE:{className:'Probe',useSQLite:true}},
     outboundService:()=>{blockedNetwork++;return new Response(null,{status:503});}}
   ]});
 return new Miniflare(options);
}
try {
 mf=start();await mf.ready;
 let ns=await mf.getDurableObjectNamespace('ACTIVITY_PREVIEW','onetomorrow-exact-local');
 let exact=ns.getByName('only-synthetic');
 for(const path of paths) for(const method of ['GET','POST']){
   const options=method==='GET'?{method}:{method,body:'synthetic-not-json'};
   await assertDisabled(await mf.dispatchFetch('http://localhost'+path,options));
   await assertDisabled(await exact.fetch('http://localhost'+path,options));
 }
 console.log('24 worker and Durable Object public-route checks: 503 and no-store');
 for(let i=0;i<2;i++)assert.equal((await exact.runSyntheticCheck()).status,'synthetic-check-passed');
 console.log('Two sequential private exact-class RPC rehearsals passed');
 const result=await Promise.all([exact.runSyntheticCheck(),exact.runSyntheticCheck()]);
 for(const check of result)assert.equal(check.status,'synthetic-check-passed');
 console.log('Two concurrent private exact-class RPC rehearsals passed');
 let pn=await mf.getDurableObjectNamespace('PROBE','onetomorrow-probe-local');
 let seeded=pn.getByName('refuse-existing');assert.equal(await seeded.seed(),'seeded');
 assert.equal(await seeded.inspect(),true);
 await assert.rejects(seeded.runSyntheticCheck(),/Synthetic activity check failed/);
 seeded=pn.getByName('refuse-existing');assert.equal(await seeded.inspect(),true);
 console.log('Nonempty object refused without removing sentinel');
 const rolled=pn.getByName('rollback');assert.equal(await rolled.rollback(),'rollback-passed');
 console.log('Injected second-write failure rolled back the first and second aggregate writes');
 const policy=pn.getByName('policy-edges');assert.equal(await policy.policyEdges(),'policy-edges-passed-replay-gap-confirmed');
 console.log('Admission/origin/consent denial, no plaintext capabilities in logical rows, low counts suppressed, expiry refused, logical cleanup; duplicate replay accepted (known activation blocker)');
 await mf.dispose();mf=null;
 mf=start();await mf.ready;
 ns=await mf.getDurableObjectNamespace('ACTIVITY_PREVIEW','onetomorrow-exact-local');
 exact=ns.getByName('only-synthetic');
 assert.equal((await exact.runSyntheticCheck()).status,'synthetic-check-passed');
 pn=await mf.getDurableObjectNamespace('PROBE','onetomorrow-probe-local');
 seeded=pn.getByName('refuse-existing');assert.equal(await seeded.inspect(),true);
 await assert.rejects(seeded.runSyntheticCheck(),/Synthetic activity check failed/);
 assert.equal(await pn.getByName('refuse-existing').inspect(),true);
 assert.equal(await pn.getByName('rollback').rollback(),'rollback-passed');
 assert.equal(blockedNetwork,0);
 console.log('Restart: clean exact object reruns; retained sentinel survives/refuses; rollback reruns; no outbound requests');
 console.log('Local workerd SQLite Durable Object runtime passed; hosted runtime NOT tested; no activation.');
}finally {if(mf)await mf.dispose();await rm(persistence,{recursive:true,force:true})}

// Synthetic-only integration. No incoming visitor request is passed to this
// harness. It uses the same storage API and policy modules as the prototype.
import * as globalPolicy from './global-activity-policy.js';
import * as sharePolicy from './share-aggregate-policy.js';
import * as capabilities from './share-capabilities-prototype.js';
import {createActivityGateway} from './activity-gateway-prototype.js';
import {createActivityOrchestrator} from './activity-orchestrator-prototype.js';
import {createShareRegistry} from './share-registry-prototype.js';
import {createCloudflareAggregateTransactions} from './cloudflare-aggregate-adapter-prototype.js';
import {createGlobalActivityStore} from './global-activity-store.js';
import {createVisitCoordinator} from './activity-coordination-prototype.js';

export const disabledActivity = createActivityGateway({enabled:false});
const ORIGIN='https://onetomorrow.today';
const START=100, END=START+30*86400000;
function requireCheck(value) { if (!value) throw Error('Synthetic activity check failed'); }

// Invoke only via a private binding on a fresh, isolated test object. The
// caller must serialize calls; the runtime wrapper blocks concurrency. Never
// run on production state. Fail without touching an existing dataset.
export async function runSyntheticActivityCheck(storage,cryptoImpl=globalThis.crypto) {
  requireCheck(typeof storage?.list==='function' && typeof storage?.transaction==='function');
  requireCheck((await storage.list({limit:1})).size===0);
  let now=START;
  const clock=()=>now, isEligiblePath=path=>path==='/today';
  const service=createActivityOrchestrator({enabled:true,origin:ORIGIN,storage,capabilities,globalPolicy,sharePolicy,cryptoImpl,clock,isEligiblePath,
    // This hook admits ONLY the synthetic requests constructed below. It is
    // not a real rate limiter or a provider authentication mechanism.
    admit:async()=>true,createGateway:createActivityGateway,createRegistry:createShareRegistry,
    createTransactions:createCloudflareAggregateTransactions,createGlobalStore:createGlobalActivityStore,createCoordinator:createVisitCoordinator});
  const store=createGlobalActivityStore({transact:createCloudflareAggregateTransactions({storage,globalPolicy,sharePolicy,clock}),policy:globalPolicy,clock});
  const post=(path,body)=>service(new Request(ORIGIN+path,{method:'POST',headers:{origin:ORIGIN,'content-type':'application/json'},body:JSON.stringify(body)}));
  await store.open(START,END);
  requireCheck((await post('/api/global-activity',{consent:false})).status===400);
  const creation=await post('/api/share-create',{destination:'/today'});
  requireCheck(creation.status===201);
  const links=await creation.json();
  const share=new URLSearchParams(new URL(links.shareLink).hash.slice(1)).get('ot-share');
  const manage=new URLSearchParams(new URL(links.managementLink).hash.slice(1)).get('ot-manage');
  requireCheck(share && manage && share!==manage);
  requireCheck((await post('/api/link-reach',{action:'view',capability:share})).status===503);
  const responses=await Promise.all(Array.from({length:20},(_,i)=>i<10?post('/api/global-activity',{consent:true}):post('/api/share-impact',{token:share})));
  requireCheck(responses.every(r=>r.status===202));
  requireCheck((await service(new Request(ORIGIN+'/api/global-activity'))).status===503);
  const registry=createShareRegistry({storage,capabilities,sharePolicy,cryptoImpl,clock,isEligiblePath});
  const id=await registry.resolveShare(share);
  requireCheck(id);
  now=END;
  await store.close();
  await storage.transaction(async tx=>{
    const key='aggregate:link:'+id;
    await tx.put(key,sharePolicy.closeAggregate(await tx.get(key),now));
  });
  const report=await service(new Request(ORIGIN+'/api/global-activity'));
  requireCheck(report.status===200);
  const global=await report.json();
  requireCheck(global.visits===20 && global.sharedVisits===10 && global.acceptedEmails===null);
  const reach=await post('/api/link-reach',{action:'view',capability:manage});
  requireCheck(reach.status===200);
  const link=await reach.json();
  requireCheck(link.optedInVisits===10 && link.countries?.unknown===10);
  requireCheck((await post('/api/link-reach',{action:'delete',capability:manage})).status===200);
  requireCheck((await post('/api/link-reach',{action:'view',capability:manage})).status===503);
  requireCheck((await store.report()).visits===20); // intentionally independent global total
  await store.retire();
  requireCheck((await storage.list({limit:1})).size===0);
  // No URLs, token values, IDs, country or raw state in the response.
  return {status:'synthetic-check-passed'};
}

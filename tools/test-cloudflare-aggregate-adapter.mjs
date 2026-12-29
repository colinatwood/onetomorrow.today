import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
async function load(path){const src=await readFile(new URL(path,import.meta.url),'utf8');return import(`data:text/javascript;base64,${Buffer.from(src).toString('base64')}`);}
const globalPolicy=await load('../workers/global-activity-policy.js');
const sharePolicy=await load('../workers/share-aggregate-policy.js');
const {createGlobalActivityStore}=await load('../workers/global-activity-store.js');
const {createVisitCoordinator}=await load('../workers/activity-coordination-prototype.js');
const {createCloudflareAggregateTransactions}=await load('../workers/cloudflare-aggregate-adapter-prototype.js');
let state=new Map(), queue=Promise.resolve(), failLink=false, transactions=0;
// Contract double, not Cloudflare runtime: serializes and commits only on success.
const storage={transaction(fn){
  transactions++;
  const run=queue.then(async()=>{
    const pending=new Map([...state].map(([k,v])=>[k,structuredClone(v)]));
    const tx={get:async key=>pending.has(key)?structuredClone(pending.get(key)):undefined,
      put:async (key,value)=>{pending.set(key,structuredClone(value));if(failLink && key.startsWith('aggregate:link:'))throw Error('write failed');},
      delete:async key=>pending.delete(key)};
    const result=await fn(tx);state=pending;return result;
  });
  queue=run.catch(()=>{});return run;
}};
const start=100, end=start+30*86400000, linkRecordId='r'.repeat(40), clock=()=>101;
const transact=createCloudflareAggregateTransactions({storage,globalPolicy,sharePolicy,clock,linkRecordId});
const store=createGlobalActivityStore({transact,policy:globalPolicy,clock});
await store.open(start,end);
await transact(tx=>tx.replaceShared(sharePolicy.emptyAggregate(start)));
const record=createVisitCoordinator({transact,globalPolicy,sharePolicy,clock});
const before=transactions;
assert.deepEqual(await record({consent:false,shared:true,country:'US'}),{status:'declined'});
assert.equal(transactions,before);
await Promise.all(Array.from({length:25},()=>record({consent:true,shared:true,country:'US'})));
assert.equal(state.get('aggregate:global').visits,25);
assert.equal(state.get('aggregate:link:'+linkRecordId).total,25);
failLink=true;
await assert.rejects(()=>record({consent:true,shared:true,country:'US'}));
assert.equal(state.get('aggregate:global').visits,25);
assert.equal(state.get('aggregate:link:'+linkRecordId).total,25);
failLink=false;
await assert.rejects(()=>transact(tx=>tx.replaceGlobal({...state.get('aggregate:global'),ip:'192.0.2.1'})));
assert.equal(Object.keys(state.get('aggregate:global')).includes('ip'),false);
assert.throws(()=>createCloudflareAggregateTransactions({storage,globalPolicy,sharePolicy,clock,linkRecordId:'bad'}));
const noLink=createCloudflareAggregateTransactions({storage,globalPolicy,sharePolicy,clock});
await assert.rejects(()=>noLink(tx=>tx.readShared()));
assert.deepEqual([...state.keys()].sort(),['aggregate:global','aggregate:link:'+linkRecordId]);
console.log('Cloudflare adapter prototype: transaction contract, validation and simulated rollback passed.');

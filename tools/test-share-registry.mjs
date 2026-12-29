import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
async function load(path){const src=await readFile(new URL(path,import.meta.url),'utf8');return import(`data:text/javascript;base64,${Buffer.from(src).toString('base64')}`);}
const capabilities=await load('../workers/share-capabilities-prototype.js');
const sharePolicy=await load('../workers/share-aggregate-policy.js');
const {createShareRegistry}=await load('../workers/share-registry-prototype.js');
let state=new Map(),queue=Promise.resolve(),now=100,failDelete=false,failCreate=false;
const storage={transaction(fn){
  const run=queue.then(async()=>{
    const pending=new Map([...state].map(([k,v])=>[k,structuredClone(v)]));
    let deletes=0;
    const tx={get:async key=>pending.has(key)?structuredClone(pending.get(key)):undefined,
      put:async (key,value)=>{pending.set(key,structuredClone(value));if(failCreate && key.startsWith('link-meta:'))throw Error('write failure');},
      delete:async key=>{pending.delete(key);deletes++;if(failDelete && deletes===2)throw Error('write failure');}};
    const result=await fn(tx);state=pending;return result;
  });
  queue=run.catch(()=>{});return run;
}};
const registry=createShareRegistry({storage,capabilities,sharePolicy,cryptoImpl:webcrypto,clock:()=>now,isEligiblePath:p=>p==='/today'});
const links=await registry.create('/today');
assert.deepEqual(Object.keys(links).sort(),['managementLink','shareLink']);
const share=new URLSearchParams(new URL(links.shareLink).hash.slice(1)).get('ot-share');
const manager=new URLSearchParams(new URL(links.managementLink).hash.slice(1)).get('ot-manage');
assert.equal(state.size,4);
assert.equal(JSON.stringify([...state]).includes(share),false);
assert.equal(JSON.stringify([...state]).includes(manager),false);
assert.deepEqual(await registry.lookup(share),{status:'unavailable'},'public share token is not management');
assert.deepEqual(await registry.retire(share),{status:'unavailable'});
assert.deepEqual(await registry.lookup('z'.repeat(43)),{status:'unavailable'});
assert.deepEqual(await registry.lookup(manager),{status:'unavailable'},'open period is not published');
const id=await registry.resolveShare(share);
assert.match(id,/^[A-Za-z0-9_-]{43}$/);
assert.equal(await registry.resolveShare(manager),null);
const key='aggregate:link:'+id;
let aggregate=state.get(key);
for(let i=0;i<10;i++) aggregate=sharePolicy.addOptedInVisit(aggregate,'US',now);
aggregate=sharePolicy.addOptedInVisit(aggregate,'CA',now);
now=100+30*86400000;
assert.equal(await registry.resolveShare(share),null,'closed collection window rejects new visits');
aggregate=sharePolicy.closeAggregate(aggregate,now);
await storage.transaction(tx=>tx.put(key,aggregate));
const result=await registry.lookup(manager);
assert.deepEqual(result,{status:'ready',optedInVisits:11,countries:null});
assert.equal(JSON.stringify(result).includes(manager),false);
failDelete=true;
assert.deepEqual(await registry.retire(manager),{status:'unavailable'});
assert.equal(state.size,4,'failed mock transaction rolls back all deletions');
failDelete=false;
assert.deepEqual(await registry.retire(manager),{status:'primary-delete-requested'});
assert.equal(state.size,0);
assert.deepEqual(await registry.lookup(manager),{status:'unavailable'});
assert.equal(await registry.resolveShare(share),null);
assert.deepEqual(await registry.retire(manager),{status:'unavailable'});
failCreate=true;
await assert.rejects(()=>registry.create('/today'));
assert.equal(state.size,0,'failed creation never returns links or persists partial mappings');
console.log('Share registry prototype: separated capabilities, withheld reports and simulated atomic retirement passed.');

import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
async function load(path){const src=await readFile(new URL(path,import.meta.url),'utf8');return import(`data:text/javascript;base64,${Buffer.from(src).toString('base64')}`);}
const globalPolicy=await load('../workers/global-activity-policy.js');
const sharePolicy=await load('../workers/share-aggregate-policy.js');
const {createVisitCoordinator}=await load('../workers/activity-coordination-prototype.js');
const day=86400000, start=100, end=start+30*day;
let global=globalPolicy.createPeriod(start,end), link=sharePolicy.emptyAggregate(start), queue=Promise.resolve(), transactions=0, fail=false;
function transact(fn){
  transactions++;
  const result=queue.then(async()=>{
    let g=structuredClone(global), l=structuredClone(link);
    const tx={readGlobal:async()=>structuredClone(g),readShared:async()=>structuredClone(l),replaceGlobal:async v=>{g=structuredClone(v);},replaceShared:async v=>{l=structuredClone(v);if(fail)throw Error('failed write');}};
    const value=await fn(tx);global=g;link=l;return value;
  });
  queue=result.catch(()=>{});return result;
}
const record=createVisitCoordinator({transact,globalPolicy,sharePolicy,clock:()=>101});
assert.deepEqual(await record({consent:false,shared:true,country:'US'}),{status:'declined'});
assert.equal(transactions,0,'declining does not touch storage');
await assert.rejects(()=>record({consent:true,shared:true,country:'US',ip:'192.0.2.1'}));
await assert.rejects(()=>record({consent:true,shared:true,country:'Boston'}));
await Promise.all(Array.from({length:20},()=>record({consent:true,shared:true,country:'US'})));
assert.equal(global.visits,20);assert.equal(global.sharedVisits,20);assert.equal(link.total,20);
await record({consent:true,shared:false,country:null});
assert.equal(global.visits,21);assert.equal(global.sharedVisits,20);assert.equal(link.total,20);
fail=true;await assert.rejects(()=>record({consent:true,shared:true,country:'US'}));
assert.equal(global.visits,21,'mock transaction rolls back first write');assert.equal(link.total,20);
assert.deepEqual(Object.keys(global).sort(),['acceptedEmails','end','sharedVisits','start','state','visits']);
assert.deepEqual(Object.keys(link).sort(),['countries','createdAt','state','total']);
console.log('Coordinated counts prototype: opt-in, atomic test updates and rollback passed.');

import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
async function load(path) {
  const source=await readFile(new URL(path,import.meta.url),'utf8');
  return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
}
const policy=await load('../workers/global-activity-policy.js');
const {createGlobalActivityStore}=await load('../workers/global-activity-store.js');
let value=null, queue=Promise.resolve(), transactions=0, failWrite=false, now=101;
const clone=x=>x===null?null:structuredClone(x);
// Test double supplies serialization and rollback; this is not a production adapter.
function transact(fn) {
  transactions++;
  const task=queue.then(async()=>{
    let pending=clone(value);
    const tx={read:async()=>clone(pending),replace:async next=>{pending=clone(next);if(failWrite)throw Error('storage failure');},remove:async()=>{pending=null;}};
    const result=await fn(tx);
    value=pending;
    return result;
  });
  queue=task.catch(()=>{});
  return task;
}
const store=createGlobalActivityStore({transact,policy,clock:()=>now});
await store.open(100,200);
const before=transactions;
assert.deepEqual(await store.visit(false,true),{status:'declined'});
assert.equal(transactions,before,'decline never touches storage');
await assert.rejects(()=>store.visit(true,true,{ip:'192.0.2.1'}));
await assert.rejects(()=>store.acceptedEmail({address:'person@example.test'}));
await Promise.all(Array.from({length:30},(_,i)=>store.visit(true,i<12)));
assert.equal(value.visits,30);assert.equal(value.sharedVisits,12);
assert.deepEqual(Object.keys(value).sort(),['acceptedEmails','end','sharedVisits','start','state','visits']);
failWrite=true;
await assert.rejects(()=>store.visit(true,false));
assert.equal(value.visits,30,'failed transaction rolls back in test double');
failWrite=false;
assert.deepEqual(await store.report(),{status:'not-available'});
await assert.rejects(()=>store.open(200,300));
now=200;
await store.close();
assert.equal((await store.report()).visits,30);
await assert.rejects(()=>store.visit(true,false));
assert.deepEqual(await store.retire(),{status:'primary-delete-requested'});
assert.deepEqual(await store.report(),{status:'not-available'});
console.log('Global store prototype: serialized test updates, rollback and whole-aggregate retirement passed.');

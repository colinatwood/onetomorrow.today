import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {disabledActivity,runSyntheticActivityCheck} from '../workers/activity-preview-service.mjs';
// Node contract simulation, not a Cloudflare runtime. Copy-on-write and
// serialized callbacks model the intended KV transaction boundary.
let records=new Map(), queue=Promise.resolve();
const storage={
  async list({limit}) {return new Map([...records].slice(0,limit));},
  transaction(fn) {
    const run=queue.then(async()=>{
      const copy=structuredClone(records);
      const result=await fn({get:async k=>copy.get(k),put:async(k,v)=>copy.set(k,v),delete:async k=>copy.delete(k)});
      records=copy; return result;
    });queue=run.catch(()=>{});return run;
  }
};
const unreadable=new Proxy({},{get(){throw Error('disabled route read request');}});
assert.equal((await disabledActivity(unreadable)).status,503);
assert.deepEqual(await runSyntheticActivityCheck(storage),{status:'synthetic-check-passed'});
assert.equal(records.size,0);
assert.deepEqual(await runSyntheticActivityCheck(storage),{status:'synthetic-check-passed'});
records.set('unrelated',{keep:true});
await assert.rejects(runSyntheticActivityCheck(storage),/Synthetic activity check failed/);
assert.deepEqual([...records],[['unrelated',{keep:true}]]);
for (const endpoint of ['global-activity','share-impact','link-reach','share-create']) {
  const {onRequest}=await import(`../functions/api/${endpoint}.js`);
  const res=await onRequest(unreadable); assert.equal(res.status,503);
  assert.equal(res.headers.get('cache-control'),'no-store');
}
const config=await readFile(new URL('../wrangler.activity-preview.toml',import.meta.url),'utf8');
assert.match(config,/^workers_dev = false$/m);assert.match(config,/^preview_urls = false$/m);
assert.match(config,/^new_sqlite_classes = \["ActivityPreview"\]$/m);assert.doesNotMatch(config,/^routes?\s*=/m);
const source=await readFile(new URL('../workers/activity-preview.mjs',import.meta.url),'utf8');
assert.match(source,/extends DurableObject/);assert.match(source,/fetch\(request\) \{ return disabledActivity\(request\); \}/);
assert.doesNotMatch(source,/process\.env|env\.ACTIVITY_PREVIEW|\.fetch\(request\)/);
console.log('Activity preview: synthetic binding contract, public lock, repeatability and nonempty-store refusal passed.');

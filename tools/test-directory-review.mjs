import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const load = async path => import(`data:text/javascript;base64,${Buffer.from(await readFile(new URL('../'+path,import.meta.url),'utf8')).toString('base64')}`);
const proxy = await load('functions/api/directory-review.js');
const worker = await load('workers/directory-review.js');
const req = (body, options={}) => new Request('https://example.org/api/directory-review', {method:'POST', headers:{'content-type':'application/json','origin':'https://example.org','cf-connecting-ip':'192.0.2.1',...options.headers}, body:typeof body === 'string' ? body : JSON.stringify(body)});
const empty = await proxy.onRequest({request:{method:'POST',get body(){throw Error('body read')}},env:{}});
assert.equal(empty.status,503);
let writes=[];
const env={REVIEW_ENABLED:'true',REVIEW_ORIGIN:'https://example.org',REVIEW_FLAGS:{put:async (...args)=>writes.push(args)},REVIEW_LIMITER:{limit:async()=>({success:true})}};
const run=async (request, override=env)=>worker.onRequest({request,env:override});
let res=await run(req({directory:'maine-house'}));
assert.equal(res.status,202); assert.deepEqual(writes,[['pending:maine-house','pending']]);
for (const body of [{directory:'maine-house',email:'person@example.org'},{directory:'other'}, {directory:'maine-house',location:'secret'}, 'x'.repeat(257)]) {
  res=await run(req(body)); assert.equal(res.status,400);
}
assert.equal(writes.length,1);
assert.equal((await run(req({directory:'maine-house'},{headers:{origin:'https://other.example'}}))).status,403);
assert.equal((await run(req({directory:'maine-house'}),{...env,REVIEW_ENABLED:'false'})).status,503);
assert.equal((await run(req({directory:'maine-house'}),{...env,REVIEW_LIMITER:{limit:async()=>({success:false})}})).status,429);
assert.equal((await run(req({directory:'maine-house'}),{...env,REVIEW_FLAGS:{put:async()=>{throw Error('unavailable')}}})).status,503);
const page = await readFile(new URL('../find-representatives.html',import.meta.url),'utf8');
assert.doesNotMatch(page, /id="reviewDirectory"/); // legacy pilot is not presented as an active submission channel
for (const directory of ['maine-local','maine-house','maine-senate','us-house','us-senate']) assert.equal((await run(req({directory}))).status,202);
console.log('Directory review fail-closed, data minimization and error checks passed.');

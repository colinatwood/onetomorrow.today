import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const adapter=await readFile(new URL('../workers/ai-contact-review-prototype.js',import.meta.url),'utf8');
const source=await readFile(new URL('../workers/ai-review-queue-prototype.js',import.meta.url),'utf8');
const adapterUrl=`data:text/javascript;base64,${Buffer.from(adapter).toString('base64')}`;
const mod=source.replace("'./ai-contact-review-prototype.js'",JSON.stringify(adapterUrl));
const {reviewFeedback}=await import(`data:text/javascript;base64,${Buffer.from(mod).toString('base64')}`);
const record={id:'test-office',jurisdiction:'Example',level:'Local',role:'Council',email:'office@example.gov'};
const sources=[{id:'source',url:'https://example.gov/office',excerpt:'Council for Example. office@example.gov'}];
const unknown={status:'insufficient',source_id:null,quote:null};
const evalMock=async()=>({authority:unknown,jurisdiction:unknown,email:{status:'supported',source_id:'source',quote:'office@example.gov'}});
for(const action of ['check','suggest']){
  const result=await reviewFeedback({action,record_id:record.id},record,sources,evalMock);
  assert.equal(result.status,'human-review-required');assert.equal(result.findings.email.status,'supported');
}
assert.equal((await reviewFeedback({action:'check',record_id:record.id},record,sources,async()=>{throw Error('offline')})).status,'verification-unavailable');
await assert.rejects(()=>reviewFeedback({action:'check',record_id:record.id,address:'private'},record,sources,evalMock));
await assert.rejects(()=>reviewFeedback({action:'check',record_id:'other'},record,sources,evalMock));
console.log('AI feedback routing: check, suggestion, failure and privacy boundaries passed.');

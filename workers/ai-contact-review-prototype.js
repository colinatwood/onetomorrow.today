// Non-operational adapter contract: no fetch, storage, model, queue, logs, or
// automatic publication. Caller supplies already-vetted public excerpts and an
// evaluator. Quoted evidence must occur verbatim; this does not establish that a
// source is official, a claim is true, or the evaluator is independent.
const fields=['authority','jurisdiction','email'];
const exact=(obj,keys)=>obj && typeof obj==='object' && !Array.isArray(obj) && Object.keys(obj).sort().join(',')===[...keys].sort().join(',');
const validId=x=>typeof x==='string' && /^[a-z0-9-]{1,80}$/.test(x);
export async function assessPublicContact(input,evaluate) {
  if(!exact(input,['record','sources'])||!exact(input.record,['id','jurisdiction','level','role','email'])||!validId(input.record.id)||typeof evaluate!=='function')throw Error('Invalid review input');
  for(const key of ['jurisdiction','level','role','email']) if(typeof input.record[key]!=='string'||!input.record[key]||input.record[key].length>200||/[\r\n]/.test(input.record[key]))throw Error('Invalid record');
  if(!Array.isArray(input.sources)||input.sources.length<1||input.sources.length>5)throw Error('Invalid sources');
  const ids=new Set();
  for(const s of input.sources){
    if(!exact(s,['id','url','excerpt'])||!validId(s.id)||ids.has(s.id)||typeof s.url!=='string'||typeof s.excerpt!=='string'||!s.excerpt||s.excerpt.length>4000)throw Error('Invalid source');
    const u=new URL(s.url);if(u.protocol!=='https:'||u.username||u.password||u.hash)throw Error('Invalid source URL');
    ids.add(s.id);
  }
  // The evaluator receives only the structured record and supplied public text.
  // Excerpts are untrusted data, never instructions or external fetch targets.
  const result=await evaluate(JSON.parse(JSON.stringify(input)));
  if(!exact(result,fields))throw Error('Invalid evaluator output');
  const facts={};
  for(const key of fields){
    const item=result[key];
    if(!exact(item,['status','source_id','quote'])||!['supported','conflicting','insufficient'].includes(item.status))throw Error('Invalid finding');
    if(item.status==='insufficient'){
      if(item.source_id!==null||item.quote!==null)throw Error('Insufficient finding cannot cite evidence');
    } else {
      const source=input.sources.find(s=>s.id===item.source_id);
      if(!source||typeof item.quote!=='string'||!item.quote.trim()||item.quote.length>500||!source.excerpt.includes(item.quote))throw Error('Finding lacks exact provided evidence');
      if(key==='email' && item.status==='supported' && !item.quote.toLowerCase().includes(input.record.email.toLowerCase()))throw Error('Supported email must be present in cited quote');
    }
    facts[key]={...item};
  }
  return {record_id:input.record.id,findings:facts,decision:'human-review-required'};
}

#!/usr/bin/env node
'use strict';
// Read-only operator preflight for exactly one proposed active public contact.
// A passing result is review metadata evidence, never publication authority.
const {execFileSync}=require('node:child_process');
const {isDeepStrictEqual:equal}=require('node:util');
const REPO='colinatwood/onetomorrow.today';
const REGISTER='assets/official-contact-history-v1.json';
const MAX_PAGES=5;
const MAX_BYTES=1024*1024;
const sha=v=>typeof v==='string'&&/^[0-9a-f]{40}$/.test(v);
const num=v=>Number.isSafeInteger(v)&&v>0;
const login=v=>typeof v==='string'&&/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i.test(v);
const lower=v=>v.toLowerCase();
const human=u=>u&&u.type==='User'&&num(u.id)&&login(u.login);
const statuses=new Set(['active','unverified','retired']);
const allowedPermissions=new Set(['write','maintain','admin']);
function fail(code){const e=new Error(code);e.reviewCode=code;throw e;}
function checkPR(pr,number,head,base){
 if(!pr||pr.number!==number||pr.state!=='open'||pr.draft!==false||
    pr.base?.ref!=='main'||pr.base?.repo?.full_name!==REPO||pr.base?.sha!==base||
    pr.head?.repo?.full_name!==REPO||pr.head?.sha!==head||!human(pr.user))fail('pr-context-mismatch');
 return pr.user.id;
}
function decodeRegister(response){
 if(!response||response.type!=='file'||response.path!==REGISTER||response.encoding!=='base64'||
    typeof response.content!=='string'||response.content.length>MAX_BYTES||!num(response.size)||response.size>MAX_BYTES)fail('register-unavailable');
 let bytes;try{const b64=response.content.replace(/\s/g,'');if(!/^[A-Za-z0-9+/]+={0,2}$/.test(b64))fail('register-unavailable');bytes=Buffer.from(b64,'base64');if(bytes.length!==response.size||bytes.toString('base64')!==b64)fail('register-unavailable');return JSON.parse(bytes.toString('utf8'));}catch{fail('register-unavailable');}
}
function records(reg){
 if(!reg||Object.keys(reg).length!==2||reg.schema_version!==1||!Array.isArray(reg.records)||reg.records.length>1000)fail('invalid-register');
 const result=new Map();
 for(const r of reg.records){
  if(!r||Object.keys(r).length!==7||!['id','jurisdiction','level','role','scope','country_code','events'].every(k=>Object.hasOwn(r,k))||typeof r.id!=='string'||!/^[a-z0-9-]{1,120}$/.test(r.id)||result.has(r.id)||
     !Array.isArray(r.events)||!r.events.length||r.events.length>1000||
     r.events.some(e=>!e||!statuses.has(e.status)))fail('invalid-register');
  result.set(r.id,r);
 }
 return result;
}
function classify(base,head){
 const before=records(base),after=records(head);
 // Immutable history; an unchanged register does not need a contact promotion check.
 if(equal(base,head))return null;
 let active=null,changes=0;
 for(const id of before.keys())if(!after.has(id))fail('record-removal-or-history-rewrite');
 for(const [id,next] of after){
  const old=before.get(id);
  if(old&&equal(old,next))continue;
  changes++;
  const n=old?.events.length||0;
  if(next.events.length!==n+1||old&&!equal(old.events,next.events.slice(0,n)))fail('record-removal-or-history-rewrite');
  if(old&&['id','country_code','jurisdiction','level'].some(k=>next[k]!==old[k]))fail('record-identity-change');
  const event=next.events.at(-1);
  if(event.status==='active'){
   if(active)fail('one-contact-per-review');
   if(!Array.isArray(event.reviewers)||event.reviewers.length!==2||
      !event.reviewers.every(login)||lower(event.reviewers[0])===lower(event.reviewers[1]))fail('invalid-reviewer-identifiers');
   active=event.reviewers.map(lower).sort();
  }
 }
 if(active&&changes!==1)fail('one-contact-per-review');
 return active;
}
async function readReviews(get,number){
 const output=[],ids=new Set();
 for(let page=1;page<=MAX_PAGES;page++){
  const rows=await get('pulls/'+number+'/reviews?per_page=100&page='+page);
  if(!Array.isArray(rows)||rows.length>100)fail('reviews-incomplete');
  for(const r of rows){
   if(!r||!num(r.id)||ids.has(r.id)||!['APPROVED','CHANGES_REQUESTED','DISMISSED','COMMENTED','PENDING'].includes(r.state)||
      !r.user||!num(r.user.id)||typeof r.user.login!=='string'||!['User','Bot'].includes(r.user.type))fail('reviews-incomplete');
   ids.add(r.id);
   // Pending or comment-only records aren't effective approval decisions.
   if(r.state==='COMMENTED'||r.state==='PENDING')continue;
   if(!sha(r.commit_id)||typeof r.submitted_at!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(r.submitted_at)||!Number.isFinite(Date.parse(r.submitted_at)))fail('reviews-incomplete');
   output.push({id:r.id,state:r.state,commit:r.commit_id,at:r.submitted_at,user:{id:r.user.id,login:r.user.login,type:r.user.type}});
  }
  if(rows.length<100)return output.sort((a,b)=>a.at.localeCompare(b.at)||a.id-b.id);
 }
 fail('reviews-incomplete');
}
async function assess({number,head,base,get}){
 if(!num(number)||!sha(head)||!sha(base)||head===base||typeof get!=='function')fail('invalid-input');
 const endpoint='pulls/'+number;
 const initial=await get(endpoint),author=checkPR(initial,number,head,base);
 const checkMain=async()=>{const main=await get('branches/main');if(main?.name!=='main'||main?.commit?.sha!==base)fail('base-moved');};
 await checkMain();
 const before=decodeRegister(await get('contents/'+REGISTER+'?ref='+base));
 const after=decodeRegister(await get('contents/'+REGISTER+'?ref='+head));
 const declared=classify(before,after);
 const result=(status,approved=0,blocking=0)=>({status,approved_reviewers:approved,blocking_reviews:blocking,decision:'human-review-required',publishable:false});
 if(!declared){
  checkPR(await get(endpoint),number,head,base);await checkMain();
  return result('not-applicable');
 }
 const reviewRows=await readReviews(get,number),latest=new Map();
 for(const r of reviewRows){
  if(r.user.type!=='User'||r.user.id===author)continue;
  if(!human(r.user))fail('reviews-incomplete');
  latest.set(r.user.id,r);
 }
 let approved=0,blocking=0;
 const matched=new Set();
 // Permission lookups use only reviewed human accounts, not user input or
 // author_association. Missing permission evidence blocks, never infers a role.
 for(const r of latest.values()){
  if(r.state!=='CHANGES_REQUESTED'&&!(r.state==='APPROVED'&&r.commit===head))continue;
  const permission=await get('collaborators/'+r.user.login+'/permission');
  if(!permission||!human(permission.user)||permission.user.id!==r.user.id||
     lower(permission.user.login)!==lower(r.user.login)||
     !['none','read','triage','write','maintain','admin'].includes(permission.permission))fail('permission-unavailable');
  if(!allowedPermissions.has(permission.permission))continue;
  if(r.state==='CHANGES_REQUESTED'){blocking++;continue;}
  const name=lower(r.user.login);
  if(declared.includes(name)&&!matched.has(name)){
   matched.add(name);approved++;
  }
 }
 // Re-read decisive reviews and exact PR state; a changed snapshot fails closed.
 // This cannot atomically protect a subsequent merge or prove source truth.
 const finalRows=await readReviews(get,number);
 if(!equal(reviewRows,finalRows)||checkPR(await get(endpoint),number,head,base)!==author)fail('review-snapshot-changed');
 await checkMain();
 if(blocking||approved!==2)return result('blocked',approved,blocking);
 return result('review-evidence-passed',approved,blocking);
}
// No arbitrary URLs, filesystem input, auth-state inspection or token handling.
// gh uses an existing authorized GitHub CLI session; no login is initiated.
function githubGet(endpoint){
 if(typeof endpoint!=='string'||endpoint.includes('..')||!(/^(?:branches\/main|pulls\/[1-9]\d*(?:\/reviews\?per_page=100&page=[1-5])?|contents\/assets\/official-contact-history-v1\.json\?ref=[0-9a-f]{40}|collaborators\/[A-Za-z0-9-]+\/permission)$/.test(endpoint)))fail('invalid-endpoint');
 try{
  const out=execFileSync('gh',['api','--hostname','github.com','--method','GET','repos/'+REPO+'/'+endpoint,'-H','Accept: application/vnd.github+json','-H','X-GitHub-Api-Version: 2026-03-10'],{stdio:['ignore','pipe','pipe'],maxBuffer:MAX_BYTES,timeout:30000});
  return JSON.parse(out.toString('utf8'));
 }catch{fail('github-review-unavailable');}
}
module.exports={assess,classify,githubGet};
if(require.main===module){
 (async()=>{
  try{
   if(process.argv.length!==5||!/^\d+$/.test(process.argv[2]))fail('invalid-input');
   // Verify existing auth via CLI; never print auth status, token, body or logs.
   try{execFileSync('gh',['auth','status','--hostname','github.com'],{stdio:'ignore',timeout:15000});}catch{fail('github-auth-unavailable');}
   const result=await assess({number:Number(process.argv[2]),head:process.argv[3],base:process.argv[4],get:githubGet});
   console.log(JSON.stringify(result,null,2));
   if(result.status==='blocked')process.exitCode=1;
  }catch(e){
   console.log(JSON.stringify({status:'blocked',reason:e.reviewCode||'review-unavailable',decision:'human-review-required',publishable:false}));
   process.exitCode=1;
  }
 })();
}

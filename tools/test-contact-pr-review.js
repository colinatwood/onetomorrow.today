'use strict';
const assert=require('node:assert/strict');
const {assess,classify,githubGet}=require('./check-contact-pr-review.js');
const BASE='a'.repeat(40),HEAD='b'.repeat(40),OLD='c'.repeat(40);
const REPO='colinatwood/onetomorrow.today',REGISTER='assets/official-contact-history-v1.json';
const user=(id,login,type='User')=>({id,login,type});
const author=user(1,'author'),alice=user(2,'alice'),bob=user(3,'bob'),carol=user(4,'carol'),bot=user(5,'robot[bot]','Bot');
const record={id:'example-office',country_code:'us',jurisdiction:'Example',level:'Local',role:'Council',scope:'Example only',events:[{status:'unverified',date:'2026-12-22'}]};
const base={schema_version:1,records:[record]};
const active={status:'active',date:'2026-12-30',reviewers:['alice','bob']};
const head={schema_version:1,records:[{...record,events:[...record.events,active]}]};
const file=(reg)=>{const bytes=Buffer.from(JSON.stringify(reg));return {type:'file',path:REGISTER,encoding:'base64',size:bytes.length,content:bytes.toString('base64')}};
const pr={number:123,state:'open',draft:false,base:{ref:'main',sha:BASE,repo:{full_name:REPO}},head:{sha:HEAD,repo:{full_name:REPO}},user:author};
const review=(id,u,state='APPROVED',commit=HEAD,at='2026-12-30T12:00:00Z')=>({id,user:u,state,commit_id:commit,submitted_at:at});
const good=[review(10,alice),review(11,bob)];
function fake(opts={}){
 let reviewCalls=0,prCalls=0,mainCalls=0;const calls=[];
 const get=async endpoint=>{
  calls.push(endpoint);
  if(endpoint==='pulls/123'){prCalls++;return prCalls===1?opts.pr||pr:opts.finalPR||opts.pr||pr;}
  if(endpoint==='branches/main'){mainCalls++;return {name:'main',commit:{sha:mainCalls===1?opts.main||BASE:opts.finalMain||opts.main||BASE}};}
  if(endpoint==='contents/'+REGISTER+'?ref='+BASE)return opts.baseResponse||file(opts.base||base);
  if(endpoint==='contents/'+REGISTER+'?ref='+HEAD)return opts.headResponse||file(opts.head||head);
  if(endpoint.startsWith('pulls/123/reviews?')){
   const page=Number(endpoint.split('page=').at(-1));if(page===1)reviewCalls++;
   if(opts.pages)return opts.pages[page-1]||[];
   return reviewCalls===1?opts.reviews||good:opts.finalReviews||opts.reviews||good;
  }
  if(endpoint.startsWith('collaborators/')){
   const name=endpoint.split('/')[1];
   const u=[alice,bob,carol].find(v=>v.login===name);
   return opts.permissions?.[name]||{user:u,permission:'write'};
  }
  throw Error('Unexpected request '+endpoint);
 };return {get,calls};
}
const run=opts=>assess({number:123,head:HEAD,base:BASE,get:fake(opts).get});
(async()=>{
 assert.equal(classify(base,base),null);
 assert.deepEqual(classify(base,head),['alice','bob']);
 const pass=await run();assert.equal(pass.status,'review-evidence-passed');assert.equal(pass.approved_reviewers,2);assert.equal(pass.publishable,false);assert.equal(pass.decision,'human-review-required');
 assert.equal((await run({head:base})).status,'not-applicable');
 const noChange=fake({head:base});await assess({number:123,head:HEAD,base:BASE,get:noChange.get});assert.ok(!noChange.calls.some(x=>x.includes('/reviews')||x.includes('/collaborators')));
 assert.equal((await run({reviews:[review(10,alice)]})).status,'blocked');
 assert.equal((await run({reviews:[review(10,alice),review(11,author)]})).approved_reviewers,1);
 assert.equal((await run({reviews:[review(10,alice),review(11,bot)]})).approved_reviewers,1);
 await assert.rejects(run({reviews:[review(10,alice),review(11,{...alice,login:'bob'})]}),/permission-unavailable/);
 assert.equal((await run({reviews:[review(10,alice),review(11,bob,'APPROVED',OLD)]})).approved_reviewers,1);
 assert.equal((await run({reviews:[...good,review(12,alice,'DISMISSED',HEAD,'2026-12-30T13:00:00Z')]})).approved_reviewers,1);
 assert.equal((await run({reviews:[...good,review(12,alice,'COMMENTED',HEAD,'2026-12-30T13:00:00Z')]})).status,'review-evidence-passed');
 assert.equal((await run({reviews:[...good,review(12,carol,'CHANGES_REQUESTED',OLD,'2026-12-30T13:00:00Z')]})).blocking_reviews,1);
 assert.equal((await run({reviews:[...good,review(12,carol,'CHANGES_REQUESTED',HEAD,'2026-12-30T13:00:00Z'),review(13,carol,'DISMISSED',HEAD,'2026-12-30T14:00:00Z')]})).status,'review-evidence-passed');
 assert.equal((await run({reviews:[review(9,alice,'CHANGES_REQUESTED',OLD,'2026-12-30T11:00:00Z'),...good]})).status,'review-evidence-passed');
 assert.equal((await run({permissions:{alice:{permission:'triage',user:alice}}})).approved_reviewers,1);
 assert.equal((await run({permissions:{alice:{permission:'maintain',user:alice},bob:{permission:'admin',user:bob}}})).status,'review-evidence-passed');
 await assert.rejects(run({permissions:{alice:{permission:'write',user:bob}}}),/permission-unavailable/);
 await assert.rejects(run({permissions:{alice:{permission:'unknown',user:alice}}}),/permission-unavailable/);
 await assert.rejects(run({pr:{...pr,draft:true}}),/pr-context-mismatch/);
 await assert.rejects(run({pr:{...pr,state:'closed'}}),/pr-context-mismatch/);
 await assert.rejects(run({pr:{...pr,head:{...pr.head,repo:{full_name:'other/repo'}}}}),/pr-context-mismatch/);
 await assert.rejects(run({finalPR:{...pr,head:{...pr.head,sha:OLD}}}),/pr-context-mismatch/);
 await assert.rejects(run({finalMain:OLD}),/base-moved/);
 await assert.rejects(run({finalReviews:[...good,review(12,carol,'CHANGES_REQUESTED')]}),/review-snapshot-changed/);
 await assert.rejects(run({reviews:[...good,review(11,bob)]}),/reviews-incomplete/);
 await assert.rejects(run({reviews:[{...good[0],commit_id:null},good[1]]}),/reviews-incomplete/);
 await assert.rejects(run({reviews:[{...good[0],state:'UNKNOWN'},good[1]]}),/reviews-incomplete/);
 const pages=[Array.from({length:100},(_,i)=>review(100+i,bot,'COMMENTED')),good];
 assert.equal((await run({pages})).status,'review-evidence-passed');
 const full=Array.from({length:5},(_,p)=>Array.from({length:100},(_,i)=>review(100+p*100+i,bot,'COMMENTED')));
 await assert.rejects(run({pages:full}),/reviews-incomplete/);
 await assert.rejects(run({head:{schema_version:1,records:[]}}),/record-removal-or-history-rewrite/);
 await assert.rejects(run({head:{schema_version:1,records:[{...record,events:[{status:'retired'},active]}]}}),/record-removal-or-history-rewrite/);
 await assert.rejects(run({head:{schema_version:1,records:[{...head.records[0],jurisdiction:'Other'}]}}),/record-identity-change/);
 await assert.rejects(run({head:{schema_version:1,records:[{...record,events:[...record.events,{...active,reviewers:['alice','ALICE']}]}]}}),/invalid-reviewer-identifiers/);
 await assert.rejects(run({head:{schema_version:1,records:[...head.records,{...head.records[0],id:'another'}]}}),/record-removal-or-history-rewrite|one-contact-per-review/);
 await assert.rejects(run({headResponse:{...file(head),size:123}}),/register-unavailable/);
 assert.throws(()=>githubGet('https://attacker.example'),/invalid-endpoint/);
 assert.throws(()=>githubGet('pulls/123/../../user'),/invalid-endpoint/);
 // Exercise the real CLI adapter against a disposable fake gh binary.
 const os=require('node:os'),fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ot-review-cli-'));
 try{
  const map={
   'pulls/123':pr,'branches/main':{name:'main',commit:{sha:BASE}},
   ['contents/'+REGISTER+'?ref='+BASE]:file(base),['contents/'+REGISTER+'?ref='+HEAD]:file(head),
   'pulls/123/reviews?per_page=100&page=1':good,
   'collaborators/alice/permission':{user:alice,permission:'write'},
   'collaborators/bob/permission':{user:bob,permission:'write'}
  };
  const fixture=path.join(temp,'fixture.json');fs.writeFileSync(fixture,JSON.stringify(map));
  fs.writeFileSync(path.join(temp,'gh'),`#!/usr/bin/env node
const fs=require('node:fs'),args=process.argv.slice(2);
if(args[0]==='auth'){process.exit(args.join(' ')==='auth status --hostname github.com'&&!process.env.OT_FAKE_AUTH_FAIL?0:1);}
if(args[0]!=='api'||args[1]!=='--hostname'||args[2]!=='github.com'||args[3]!=='--method'||args[4]!=='GET'||!args[5].startsWith('repos/colinatwood/onetomorrow.today/'))process.exit(9);
const data=JSON.parse(fs.readFileSync(process.env.OT_FAKE_FIXTURE,'utf8'))[args[5].slice('repos/colinatwood/onetomorrow.today/'.length)];
if(!data)process.exit(8);process.stdout.write(JSON.stringify(data));
`,{mode:0o700});
  const env={...process.env,PATH:temp+path.delimiter+process.env.PATH,OT_FAKE_FIXTURE:fixture};
  const cli=()=>spawnSync(process.execPath,[path.join(__dirname,'check-contact-pr-review.js'),'123',HEAD,BASE],{env,encoding:'utf8'});
  let result=cli();assert.equal(result.status,0);assert.equal(JSON.parse(result.stdout).status,'review-evidence-passed');
  assert.ok(!result.stdout.includes('alice')&&!result.stdout.includes('bob')&&!result.stdout.includes('example-office'));
  env.OT_FAKE_AUTH_FAIL='1';result=cli();assert.equal(result.status,1);assert.equal(JSON.parse(result.stdout).reason,'github-auth-unavailable');
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
 console.log('Contact PR review: exact ref, current human approval, stable identities, permissions, dismissal/conflict, pagination and no publication passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});

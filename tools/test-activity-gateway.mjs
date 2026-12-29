import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('../workers/activity-gateway-prototype.js',import.meta.url),'utf8');
const {createActivityGateway}=await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
const origin='https://onetomorrow.today',share='s'.repeat(43),manage='m'.repeat(43),calls=[];
let allowed=true,fail=false;
const handlers={
  recordPlain:async()=>{calls.push(['plain']);if(fail)throw Error('internal secret');return {status:'accepted'};},
  recordShared:async value=>{calls.push(['shared',value]);return {status:'accepted'};},
  createLink:async destination=>{calls.push(['create',destination]);return {shareLink:origin+destination+'#ot-share='+share,managementLink:origin+'/link-reach#ot-manage='+manage};},
  readLink:async token=>{calls.push(['view',token]);return {status:'ready',optedInVisits:20,countries:{US:10,CA:10}};},
  deleteLink:async token=>{calls.push(['delete',token]);return {status:'primary-delete-requested'};},
  readGlobal:async()=>({status:'closed',start:100,end:200,visits:30,sharedVisits:20,acceptedEmails:null})
};
const disabled=createActivityGateway();
const unreadable=new Proxy({}, {get(){throw Error('disabled service inspected request');}});
assert.equal((await disabled(unreadable)).status,503);
const missingGuard=createActivityGateway({enabled:true,origin,handlers});
assert.equal((await missingGuard(unreadable)).status,503);
const gateway=createActivityGateway({enabled:true,origin,handlers,admit:async action=>{assert.equal(typeof action,'string');return allowed;}});
const post=(path,body,extra={})=>new Request(origin+path,{method:'POST',headers:{origin,'content-type':'application/json',...(extra.headers||{})},body:JSON.stringify(body)});
let req=post('/api/global-activity',{consent:true},{headers:{origin:'https://other.example'}});
assert.equal((await gateway(req)).status,400);assert.equal(req.bodyUsed,false);
req=post('/api/global-activity?code=secret',{consent:true});
assert.equal((await gateway(req)).status,400);assert.equal(req.bodyUsed,false);
allowed=false;req=post('/api/global-activity',{consent:true});
assert.equal((await gateway(req)).status,503);assert.equal(req.bodyUsed,false);assert.equal(calls.length,0);
allowed=true;
assert.equal((await gateway(post('/api/global-activity',{consent:false}))).status,400);
assert.equal((await gateway(post('/api/global-activity',{consent:true,email:'person@example.test'}))).status,400);
assert.equal(calls.length,0);
let res=await gateway(post('/api/global-activity',{consent:true}));
assert.equal(res.status,202);assert.equal(res.headers.get('cache-control'),'no-store');
assert.deepEqual(await res.json(),{status:'accepted'});
assert.equal((await gateway(post('/api/share-impact',{token:share,country:'US'}))).status,400);
req=post('/api/share-impact',{token:share});Object.defineProperty(req,'cf',{value:{country:'CA'}});
res=await gateway(req);assert.equal(res.status,202);
assert.deepEqual(calls.at(-1),['shared',{token:share,country:'CA'}]);
req=post('/api/share-impact',{token:share});Object.defineProperty(req,'cf',{value:{country:'T1'}});
await gateway(req);assert.deepEqual(calls.at(-1),['shared',{token:share,country:'unknown'}]);
res=await gateway(post('/api/share-create',{destination:'/today'}));assert.equal(res.status,201);
const created=await res.json();assert.deepEqual(Object.keys(created).sort(),['managementLink','shareLink']);
assert.equal((await gateway(post('/api/share-create',{destination:'/today?name=x'}))).status,400);
assert.equal((await gateway(post('/api/share-create',{destination:'/'+ 'a'.repeat(1100)}))).status,400);
res=await gateway(post('/api/link-reach',{action:'view',capability:manage}));assert.equal(res.status,200);
assert.deepEqual(await res.json(),{status:'ready',optedInVisits:20,countries:{US:10,CA:10}});
assert.equal((await gateway(post('/api/link-reach',{action:'delete',capability:manage,person:'x'}))).status,400);
res=await gateway(post('/api/link-reach',{action:'delete',capability:manage}));assert.deepEqual(await res.json(),{status:'primary-delete-requested'});
res=await gateway(new Request(origin+'/api/global-activity'));assert.equal(res.status,200);assert.equal((await res.json()).visits,30);
handlers.readLink=async()=>({status:'ready',optedInVisits:11,countries:{US:10,CA:1}});
assert.equal((await gateway(post('/api/link-reach',{action:'view',capability:manage}))).status,503);
handlers.readGlobal=async()=>({status:'closed',start:100,end:200,visits:11,sharedVisits:10,acceptedEmails:null});
assert.equal((await gateway(new Request(origin+'/api/global-activity'))).status,503);
fail=true;res=await gateway(post('/api/global-activity',{consent:true}));assert.equal(res.status,503);assert.doesNotMatch(await res.text(),/internal secret/);
console.log('Activity gateway prototype: disabled boundary, explicit inputs, bounded bodies and suppressed outputs passed.');

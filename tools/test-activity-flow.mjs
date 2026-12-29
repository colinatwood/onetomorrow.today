// Local integration test only. All requests and storage are synthetic and
// in-memory; this file supplies no production endpoint or Cloudflare binding.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import vm from 'node:vm';
async function source(path){return readFile(new URL(path,import.meta.url),'utf8');}
async function load(path){return import(`data:text/javascript;base64,${Buffer.from(await source(path)).toString('base64')}`);}
const globalPolicy=await load('../workers/global-activity-policy.js');
const sharePolicy=await load('../workers/share-aggregate-policy.js');
const capabilities=await load('../workers/share-capabilities-prototype.js');
const {createShareRegistry}=await load('../workers/share-registry-prototype.js');
const {createCloudflareAggregateTransactions}=await load('../workers/cloudflare-aggregate-adapter-prototype.js');
const {createGlobalActivityStore}=await load('../workers/global-activity-store.js');
const {createVisitCoordinator}=await load('../workers/activity-coordination-prototype.js');
const {mountGlobalVisitConsent}=await load('../assets/global-visit-consent-v1.js');
const {mountLinkReachManager}=await load('../assets/link-reach-manager-v1.js');
const sharePrompt=await source('../assets/share-consent-v1.js');

let data=new Map(), queue=Promise.resolve(), now=100, transactions=0;
const storage={transaction(fn){
  transactions++;
  const run=queue.then(async()=>{
    const pending=new Map([...data].map(([key,value])=>[key,structuredClone(value)]));
    const tx={get:async key=>pending.has(key)?structuredClone(pending.get(key)):undefined,
      put:async (key,value)=>{pending.set(key,structuredClone(value));},delete:async key=>pending.delete(key)};
    const result=await fn(tx);data=pending;return result;
  });
  queue=run.catch(()=>{});return run;
}};
const clock=()=>now, start=100, end=start+30*86400000;
const makeTransactions=linkRecordId=>createCloudflareAggregateTransactions({storage,globalPolicy,sharePolicy,clock,linkRecordId});
const globalStore=createGlobalActivityStore({transact:makeTransactions(null),policy:globalPolicy,clock});
const registry=createShareRegistry({storage,capabilities,sharePolicy,cryptoImpl:webcrypto,clock,isEligiblePath:p=>p==='/today'});
await globalStore.open(start,end);
const links=await registry.create('/today');
const shareToken=new URLSearchParams(new URL(links.shareLink).hash.slice(1)).get('ot-share');
const managerToken=new URLSearchParams(new URL(links.managementLink).hash.slice(1)).get('ot-manage');
const recordId=await registry.resolveShare(shareToken);
assert.ok(recordId);
assert.equal(JSON.stringify([...data]).includes(shareToken),false);
assert.equal(JSON.stringify([...data]).includes(managerToken),false);

function dom() {
  const make=tag=>({tag,children:[],attrs:{},disabled:false,textContent:'',append(...items){this.children.push(...items)},prepend(item){this.children.unshift(item)},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,fn){this[k]=fn},remove(){this.removed=true},focus(){this.focused=true}});
  const root=make('main');
  return {root,document:{createElement:make,getElementById:()=>root}};
}
let sharedRequests=0,plainRequests=0,managerRequests=0;
async function sharedHandler(url,options,country){
  sharedRequests++;
  assert.equal(url,'/api/share-impact');assert.equal(options.credentials,'omit');
  const body=JSON.parse(options.body);assert.deepEqual(Object.keys(body),['token']);
  const id=await registry.resolveShare(body.token);if(!id)return {status:503};
  const coordinator=createVisitCoordinator({transact:makeTransactions(id),globalPolicy,sharePolicy,clock});
  await coordinator({consent:true,shared:true,country}); // country is trusted test metadata, not request text
  return {status:202};
}
async function plainHandler(url,options){
  plainRequests++;
  assert.equal(url,'/api/global-activity');assert.equal(options.credentials,'omit');
  assert.deepEqual(JSON.parse(options.body),{consent:true});
  const coordinator=createVisitCoordinator({transact:makeTransactions(null),globalPolicy,sharePolicy,clock});
  await coordinator({consent:true,shared:false,country:null});return {status:202};
}
function sharedPanel(country){
  const {root,document}=dom();let cleaned=false;
  vm.runInNewContext(sharePrompt,{URLSearchParams,AbortController,setTimeout,clearTimeout,
    location:{hash:'#ot-share='+shareToken,pathname:'/today',search:''},
    history:{state:null,replaceState(_s,_t,path){assert.equal(path,'/today');cleaned=true;}},document,
    fetch:(url,options)=>sharedHandler(url,options,country)});
  assert.equal(cleaned,true);return root.children[0];
}
let panel=sharedPanel('US'),before=transactions;
panel.children[3].click();
assert.equal(sharedRequests,0);assert.equal(transactions,before,'decline does not touch storage');
const sharePanels=Array.from({length:20},(_,i)=>sharedPanel(i<10?'US':'CA'));
await Promise.all(sharePanels.map(p=>p.children[2].click()));
await sharePanels[0].children[2].click();assert.equal(sharedRequests,20,'repeated click does not resubmit');
const plainPanels=Array.from({length:10},()=>{const d=dom();return mountGlobalVisitConsent({document:d.document,root:d.root,fetcher:plainHandler});});
await Promise.all(plainPanels.map(p=>p.children[2].click()));
assert.equal(plainRequests,10);
assert.equal(data.get('aggregate:global').visits,30);
assert.equal(data.get('aggregate:global').sharedVisits,20);
assert.equal(data.get('aggregate:link:'+recordId).total,20);

// A stale resolved ID after deletion must not increment the global aggregate.
const other=await registry.create('/today');
const otherShare=new URLSearchParams(new URL(other.shareLink).hash.slice(1)).get('ot-share');
const otherManage=new URLSearchParams(new URL(other.managementLink).hash.slice(1)).get('ot-manage');
const staleId=await registry.resolveShare(otherShare);
assert.deepEqual(await registry.retire(otherManage),{status:'primary-delete-requested'});
const staleCoordinator=createVisitCoordinator({transact:makeTransactions(staleId),globalPolicy,sharePolicy,clock});
await assert.rejects(()=>staleCoordinator({consent:true,shared:true,country:'US'}));
assert.equal(data.get('aggregate:global').visits,30);

now=end;
await globalStore.close();
await storage.transaction(async tx=>{
  const key='aggregate:link:'+recordId;
  await tx.put(key,sharePolicy.closeAggregate(await tx.get(key),now));
});
assert.deepEqual(await globalStore.report(),{status:'closed',start,end,visits:30,sharedVisits:20,acceptedEmails:null});
const d=dom(), historyCalls=[];
async function managerHandler(url,options){
  managerRequests++;assert.equal(url,'/api/link-reach');assert.equal(options.credentials,'omit');
  const body=JSON.parse(options.body);
  const result=body.action==='view'?await registry.lookup(body.capability):await registry.retire(body.capability);
  return {status:result.status==='unavailable'?503:200,json:async()=>result};
}
assert.deepEqual(mountLinkReachManager({document:d.document,root:d.root,
  location:{pathname:'/link-reach',search:'',hash:'#ot-manage='+managerToken},
  history:{state:null,replaceState(_s,_t,url){historyCalls.push(url);}},fetcher:managerHandler,confirmDelete:()=>true}),{status:'mounted'});
assert.deepEqual(historyCalls,['/link-reach']);assert.equal(managerRequests,0);
panel=d.root.children[0];await panel.children[2].click();
assert.match(panel.children[5].textContent,/20 consented visits/);
assert.match(panel.children[5].textContent,/CA: 10/);assert.match(panel.children[5].textContent,/US: 10/);
await panel.children[3].click();
assert.match(panel.children[5].textContent,/combined global totals may remain/i);
assert.deepEqual(await registry.lookup(managerToken),{status:'unavailable'});
assert.equal((await globalStore.report()).visits,30,'removing a link does not erase combined global counts');
console.log('Activity integration prototype: consent, coordinated aggregates, private lookup and primary retirement passed in memory.');

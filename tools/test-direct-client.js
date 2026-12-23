const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
class Element {
  constructor(id){this.id=id;this.value='';this.checked=false;this.disabled=false;this.hidden=false;this.textContent='';this.handlers={};}
  addEventListener(type,fn){(this.handlers[type] ||= []).push(fn);}
  click(){let result; for(const fn of this.handlers.click || []) result=fn({target:this}); return result;}
  async change(){for(const fn of this.handlers.change || []) await fn({target:this});}
  focus(){this.focused=true;}
}
const names=['enableDirectSend','directInfo','directFields','directReply','directConsent','directSendButton','directChallenge','composerRecipient','composerSubject','composerMessage','composerPlace','composerStage','clearComposer','directReference','approvedRecipients'];
const e=Object.fromEntries(names.map(name=>[name,new Element(name)]));
e.directFields.hidden=true;
e.clearComposer.addEventListener('click',()=>{
  for(const id of ['composerRecipient','composerSubject','composerMessage','composerPlace']) e[id].value='';
});
let callback;
let resets=0;
const turnstile={render(_element,options){callback=options.callback;assert.equal(options.action,'representative_send');return 'widget';},reset(id){assert.equal(id,'widget');resets++;}};
const window={turnstile};
const calls=[];
let finishSend;
const fetch=async (url,options)=>{
  calls.push({url,options});
  if(!options.method) return {ok:true,json:async()=>({enabled:true,siteKey:'public-test-key',recipients:['office@example.gov']})};
  return new Promise(resolve=>{finishSend=resolve;});
};
const document={getElementById:id=>e[id],head:{appendChild(){throw Error('unexpected script load');}},createElement(){throw Error('unexpected element');}};
async function run(){
  vm.runInNewContext(fs.readFileSync('assets/direct-representative-send-v1.js','utf8'),{document,window,fetch,Error,JSON,Array});
  assert.equal(calls.length,0);
  await e.enableDirectSend.click();
  assert.equal(calls.length,1);
  assert.equal(calls[0].url,'/api/representative-send');
  assert.equal(e.directFields.hidden,false);
  e.composerRecipient.value='office@example.gov';e.directReply.value='reply@example.org';
  e.composerSubject.value='Question';e.composerMessage.value='Text';e.composerPlace.value='Example';
  e.directConsent.checked=true;await e.directConsent.change();
  assert.equal(e.directSendButton.disabled,true);
  callback('challenge-token');
  assert.equal(e.directSendButton.disabled,false);
  e.directReply.value='';
  await e.directSendButton.click();
  assert.equal(e.directReply.focused,true);
  assert.match(e.directInfo.textContent,/address for replies/);
  assert.equal(calls.length,1);
  e.directReply.value='reply@example.org';
  const pending = e.directSendButton.click();
  assert.equal(calls.length,2);
  for(const id of ['composerRecipient','directReply','composerSubject','composerMessage','composerPlace','composerStage','clearComposer','directConsent']) assert.equal(e[id].disabled,true,id);
  finishSend({status:202,json:async()=>({accepted:true,reference:'test-reference'})});
  await pending;
  for(const id of ['composerRecipient','directReply','composerSubject','composerMessage','composerPlace','composerStage','clearComposer','directConsent']) assert.equal(e[id].disabled,false,id);
  assert.equal(calls[1].options.credentials,'omit');
  const payload=JSON.parse(calls[1].options.body);
  assert.equal(payload.replyTo,'reply@example.org');
  assert.equal(payload.message,'Text\n\nCommunity or region: Example');
  assert.equal(e.directReply.value,'');
  assert.equal(e.composerMessage.value,'');
  assert.equal(e.directConsent.checked,false);
  assert.match(e.directReference.textContent,/test-reference/);
  assert.match(e.directInfo.textContent,/Delivery is not guaranteed/);
  assert.equal(resets,1);
  e.composerRecipient.value='office@example.gov';e.directReply.value='reply@example.org';
  e.composerSubject.value='Question';e.composerMessage.value='Keep this draft';
  e.directConsent.checked=true;await e.directConsent.change();callback('second-token');
  e.composerStage.disabled=true;
  const failed=e.directSendButton.click();
  finishSend({status:503,json:async()=>({error:'unavailable'})});await failed;
  assert.equal(e.composerMessage.value,'Keep this draft');
  assert.equal(e.composerStage.disabled,true);
  assert.equal(e.clearComposer.disabled,false);
  assert.match(e.directInfo.textContent,/not confirmed/);
  await e.clearComposer.click();
  assert.equal(e.directReference.textContent,'');
  console.log('Direct sender client consent, submission and clearing checks passed.');
}
run().catch(error=>{console.error(error);process.exitCode=1;});

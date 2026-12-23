const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

async function run() {
  const elements = {
    requestDirectoryReview:{disabled:true,addEventListener(type,fn){this.click=fn;}},
    reviewDirectory:{value:'',disabled:false,focus(){this.focused=true;}},
    reviewStatus:{textContent:''}
  };
  let calls=[], finish;
  const context={document:{getElementById:id=>elements[id]},fetch:(...args)=>{
    calls.push(args); return new Promise(resolve=>{finish=resolve;});
  }};
  vm.runInNewContext(fs.readFileSync('assets/directory-review-v1.js','utf8'),context);
  const button=elements.requestDirectoryReview, selector=elements.reviewDirectory, status=elements.reviewStatus;
  assert.equal(button.disabled,false);
  await button.click();
  assert.equal(calls.length,0); assert.equal(selector.focused,true);
  selector.value='maine-house';
  const pending=button.click();
  assert.equal(button.disabled,true); assert.equal(selector.disabled,true);
  assert.equal(calls[0][0],'/api/directory-review');
  assert.equal(calls[0][1].credentials,'omit');
  assert.equal(calls[0][1].body,'{"directory":"maine-house"}');
  finish({status:202}); await pending;
  assert.equal(selector.value,''); assert.match(status.textContent,/Review requested/);
  assert.equal(button.disabled,false); assert.equal(selector.disabled,false);
  selector.value='us-house';
  const retry=button.click(); finish({status:503}); await retry;
  assert.equal(selector.value,'us-house'); assert.match(status.textContent,/not available/);
  assert.equal(button.disabled,false); assert.equal(selector.disabled,false);
  console.log('Directory review client payload, feedback and state checks passed.');
}
run().catch(error=>{console.error(error);process.exitCode=1;});

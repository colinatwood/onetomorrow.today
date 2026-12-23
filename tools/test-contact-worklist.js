const assert=require('node:assert/strict');
const {worklist}=require('./contact-review-worklist');
const register={records:[{id:'a',role:'Council',events:[{status:'active',email:'a@example.gov',review_after:'2026-12-31'}]},{id:'b',role:'Office',events:[{status:'unverified',email:'b@example.gov',review_after:'2026-12-31'}]}]};
assert.deepEqual(worklist(register,'2026-12-31'),[{id:'a',flags:[]},{id:'b',flags:['needs-review']}]);
assert.deepEqual(worklist(register,'2027-01-01',[{id:'a',role:'Council',email:'new@example.gov',source_reachable:false}])[0].flags,['review-overdue','source-unreachable','contact-changed']);
assert.throws(()=>worklist(register,'invalid'));
assert.throws(()=>worklist(register,'2027-01-01',[{id:'a',email:'x',role:'r',source_reachable:true,visitor:'not allowed'}]));
assert.throws(()=>worklist(register,'2027-01-01',[{id:'z',email:'x',role:'r',source_reachable:true}]));
console.log('Contact worklist: due dates, differing observations and invalid fields passed.');

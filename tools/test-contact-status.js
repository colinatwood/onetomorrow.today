const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const script=fs.readFileSync('assets/contact-status-v2.js','utf8');
function render(now,status,due) {
  const element={dataset:{contactStatus:status,reviewAfter:due},textContent:'unchanged'};
  class FakeDate extends Date {constructor(){super(now)}}
  vm.runInNewContext(script,{Date:FakeDate,Number,String,document:{querySelectorAll:()=>[element]}});
  return element.textContent;
}
assert.match(render('2027-03-22T12:00:00','active','2027-03-22'),/reviewed/);
assert.match(render('2027-03-23T12:00:00','active','2027-03-22'),/overdue/);
assert.equal(render('2027-03-23T12:00:00','unverified','2027-03-22'),'unchanged');
assert.equal(render('2027-03-23T12:00:00','active','bad'),'unchanged');
console.log('Contact status: due boundary, overdue and unverified handling passed.');

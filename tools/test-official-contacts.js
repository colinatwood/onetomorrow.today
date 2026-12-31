const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const root = path.resolve(__dirname,'..');
const data = JSON.parse(fs.readFileSync(path.join(root,'assets/official-contact-history-v1.json'),'utf8'));
const page = fs.readFileSync(path.join(root,'find-representatives.html'),'utf8');
for (const record of data.records) {
  assert(page.includes(record.id) === false); // IDs remain in the machine-readable source, not visitor parameters.
  assert(page.includes(record.events.at(-1).email));
  assert.match(page, /<span data-contact-status=/); // status updates must not replace the adjacent Check this link
}
const dir=fs.mkdtempSync(path.join(root,'.contact-test-'));
try {
  fs.mkdirSync(path.join(dir,'tools'));fs.mkdirSync(path.join(dir,'assets'));
  fs.copyFileSync(path.join(root,'tools/render-official-contacts.js'),path.join(dir,'tools/render-official-contacts.js'));
  const pagePath=path.join(dir,'find-representatives.html');
  const dataPath=path.join(dir,'assets/official-contact-history-v1.json');
  fs.writeFileSync(pagePath,'<!-- OFFICIAL CONTACTS START --><!-- OFFICIAL CONTACTS END -->');
  const fixture=JSON.parse(JSON.stringify(data));
  fixture.records[0].events.push({...fixture.records[0].events[0],date:'2027-01-01',status:'retired',note:'No longer in service'});
  fs.writeFileSync(dataPath,JSON.stringify(fixture));
  const run=()=>spawnSync(process.execPath,[path.join(dir,'tools/render-official-contacts.js')],{encoding:'utf8'});
  assert.equal(run().status,0);
  let rendered=fs.readFileSync(pagePath,'utf8');
  assert.match(rendered,/Retired — do not use/);
  assert.match(rendered,/Former public email \(historical only\)/);
  assert.match(rendered,/data-contact-state="retired"/);
  assert(!rendered.includes('mailto:'+fixture.records[0].events[0].email));
  assert.match(rendered,/Contact history/);
  assert.match(rendered,/Last recorded contact review/);
  assert.match(rendered,/A source check is not independent contact verification/);
  assert.doesNotMatch(rendered,/No automatic review is scheduled/);
  fixture.records[0].events[0].visitor_email='not-permitted@example.test';
  fs.writeFileSync(dataPath,JSON.stringify(fixture));
  assert.notEqual(run().status,0,'unexpected identifying fields must fail validation');
  delete fixture.records[0].events[0].visitor_email;
  fixture.records[0].events[1].source_url='javascript:alert(1)';
  fs.writeFileSync(dataPath,JSON.stringify(fixture));
  assert.notEqual(run().status,0,'non-HTTPS sources must fail validation');
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
console.log('Official contact history, retired address handling, source and field validation passed.');

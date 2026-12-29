import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
const source=await readFile(new URL('../workers/share-capabilities-prototype.js',import.meta.url),'utf8');
const {prepareShareLinks,capabilityIndex}=await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const result=await prepareShareLinks({cryptoImpl:webcrypto,destination:'/today',isEligiblePath:p=>p==='/today'});
const share=new URL(result.client.shareLink), manage=new URL(result.client.managementLink);
assert.equal(share.origin,'https://onetomorrow.today');assert.equal(share.pathname,'/today');
assert.equal(manage.pathname,'/link-reach');assert.equal(share.search,'');assert.equal(manage.search,'');
const publicToken=new URLSearchParams(share.hash.slice(1)).get('ot-share');
const privateToken=new URLSearchParams(manage.hash.slice(1)).get('ot-manage');
assert.match(publicToken,/^[A-Za-z0-9_-]{43}$/);assert.match(privateToken,/^[A-Za-z0-9_-]{43}$/);
assert.notEqual(publicToken,privateToken);
assert.equal(result.mapping.shareIndex,await capabilityIndex(webcrypto,'share',publicToken));
assert.equal(result.mapping.manageIndex,await capabilityIndex(webcrypto,'manage',privateToken));
assert.notEqual(await capabilityIndex(webcrypto,'share',privateToken),result.mapping.manageIndex);
assert.equal(JSON.stringify(result.mapping).includes(publicToken),false);
assert.equal(JSON.stringify(result.mapping).includes(privateToken),false);
assert.deepEqual(Object.keys(result.mapping).sort(),['manageIndex','recordId','shareIndex']);
for (const destination of ['https://evil.example/','//evil.example/','/today?person=1','/today#fragment','/../today']) {
  await assert.rejects(()=>prepareShareLinks({cryptoImpl:webcrypto,destination,isEligiblePath:()=>true}));
}
await assert.rejects(()=>prepareShareLinks({cryptoImpl:webcrypto,destination:'/api/test',isEligiblePath:()=>false}));
await assert.rejects(()=>capabilityIndex(webcrypto,'manage','bad'));
const broken={getRandomValues(bytes){return bytes.fill(1);},subtle:webcrypto.subtle};
await assert.rejects(()=>prepareShareLinks({cryptoImpl:broken,destination:'/',isEligiblePath:()=>true}));
console.log('Share capability prototype: separate links, scoped indexes and unsafe destinations checked.');

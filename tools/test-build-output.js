#!/usr/bin/env node
const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');const os=require('node:os');const {execFileSync}=require('node:child_process');
const ROOT=path.join(__dirname,'..');const OUT=path.join(ROOT,'dist');const expected=require('./public-files.json');const have=(root,dir='')=>fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(e=>e.isDirectory()?have(root,path.join(dir,e.name)):[path.join(dir,e.name)]).sort();
assert.deepEqual(have(OUT),[...expected].sort(),'dist must contain only explicitly approved paths');
const set=new Set(expected);function resolveLink(value,from='/') {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(value))return;
  const url=new URL(value,'https://onetomorrow.today'+from);const name=url.pathname.slice(1)||'index.html';
  if (!set.has(name) && !set.has(`${name}.html`))throw new Error(`Built page ${from} references absent path ${url.pathname}`);
}
for(const f of expected.filter(x=>x.endsWith('.html'))) {
 const html=fs.readFileSync(path.join(OUT,f),'utf8');for(const m of html.matchAll(/\b(?:href|src)=["']([^"']+)["']/gi))resolveLink(m[1],'/'+f);
}
for(const f of expected.filter(x=>x.endsWith('.css'))) {
 for(const m of fs.readFileSync(path.join(OUT,f),'utf8').matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g))resolveLink(m[1].trim(),'/'+f);
}
const rules=fs.readFileSync(path.join(OUT,'_redirects'),'utf8').split(/\r?\n/).filter(l=>l.trim()&&!l.trim().startsWith('#'));const seen=new Set();for(const line of rules){const [from,to,status]=line.trim().split(/\s+/);assert(!seen.has(from),`duplicate redirect ${from}`);seen.add(from);assert(['301','302','307','308'].includes(status),`redirect status ${line}`);resolveLink(to);}
// Test unreviewed root and assets files in a disposable fixture, never by adding
// them to the real project. Also verify missing approved file fails closed.
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'onetomorrow-public-build-'));try {
 fs.mkdirSync(path.join(temp,'tools'));fs.copyFileSync(path.join(ROOT,'tools/build.js'),path.join(temp,'tools/build.js'));fs.copyFileSync(path.join(ROOT,'tools/public-files.json'),path.join(temp,'tools/public-files.json'));
 for(const f of expected){const to=path.join(temp,f);fs.mkdirSync(path.dirname(to),{recursive:true});fs.writeFileSync(to,'fixture');}
 for(const f of ['README.md','docs/private.md','assets/not-approved.txt','assets/not-approved.zip','unreviewed.html']){const to=path.join(temp,f);fs.mkdirSync(path.dirname(to),{recursive:true});fs.writeFileSync(to,'not public');}
 execFileSync(process.execPath,[path.join(temp,'tools/build.js')]);assert.deepEqual(have(path.join(temp,'dist')),[...expected].sort());fs.rmSync(path.join(temp,'index.html'));assert.throws(()=>execFileSync(process.execPath,[path.join(temp,'tools/build.js')],{stdio:'ignore'}));
}finally{fs.rmSync(temp,{recursive:true,force:true});}
console.log(`Build isolation: ${expected.length} approved files, ${rules.length} redirects, internal HTML/CSS paths and unreviewed-fixture rejection passed.`);

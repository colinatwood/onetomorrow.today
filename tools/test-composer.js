const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const calls = [];
const templates = JSON.parse(fs.readFileSync('assets/outreach-templates-v5.json','utf8'));
assert.equal(templates.templates.length,1,'only the initial local template is offered');
// Synthetic second template exercises cancellation if more stages are introduced later.
templates.templates.push({...templates.templates[0],id:'test-next',title:'Test only',subject:'Test subject',paragraphs:['Test message']});
const finderHtml = fs.readFileSync('find-representatives.html','utf8');
assert.match(finderHtml, /<select id="finderCountry" disabled aria-describedby="quickLocationHelp">/);
assert.match(finderHtml, /<select id="finderLevel" disabled aria-describedby="finderAdvice">/);
assert.match(finderHtml, /All listed directories are shown below\. Country and level filters require JavaScript\./);
const directoryRows=[...finderHtml.matchAll(/<li data-directory\b[^\n]*?<\/li>/g)].map(x=>x[0]);
assert.ok(directoryRows.length>0);
for(const row of directoryRows) assert.match(row,/template=directory-check\.yml[^>]*>Check this<\/a>/);
assert.match(finderHtml,/<p id="noDirectorySuggestion" hidden>/);
assert.match(finderHtml,/<noscript><p>If no directory below covers your area/);
assert.doesNotMatch(finderHtml,/id="reviewDirectory"/);
const mainePilot = finderHtml.match(/<details id="maine-pilot">([\s\S]*?)<\/details>/);
assert.ok(mainePilot, 'Maine pathway remains available without JavaScript');
assert.doesNotMatch(mainePilot[1], /<(?:form|input|iframe|script)\b/i, 'pilot must not collect or submit location data');
assert.match(mainePilot[1], /may have several districts/i);
assert.match(mainePilot[1], /may ask for more information/i);
assert.match(mainePilot[1], /directory is unavailable/i);
assert.match(mainePilot[1], /Do not assume the first result is yours/i);
assert.match(mainePilot[1], /relay guidance/i);
for (const url of [
  'https://www.maine.gov/local/index.html',
  'https://www.legislature.maine.gov/house/MemberProfiles/ListAlphaTown',
  'https://www.legislature.maine.gov/senate-home-page/find-your-state-senator',
  'https://www.house.gov/representatives/find-your-representative',
  'https://www.senate.gov/senators/senators-contact.htm',
  'https://www.legislature.maine.gov/house/house/MemberProfiles/ContactYourLegislator',
  'https://www.maine.gov/sos/elections-voting/information-about-voting'
]) assert.ok(mainePilot[1].includes(`href="${url}" referrerpolicy="no-referrer"`), `missing private starting link ${url}`);
const euMembers = 'at be bg hr cy cz dk ee fi fr de gr hu ie it lv lt lu mt nl pl pt ro sk si es se'.split(' ');
const euEntry = finderHtml.match(/<li data-directory data-countries="([^"]+)" data-levels="regional"><a href="https:\/\/www\.europarl\.europa\.eu\/meps\/en\/home"/);
assert.ok(euEntry, 'European Parliament directory exists');
for (const code of euMembers) {
  assert.ok(finderHtml.includes(`<option value="${code}">`), `missing EU country option ${code}`);
  assert.ok(euEntry[1].split(' ').includes(code), `missing EU regional directory for ${code}`);
}
for (const [code, url] of [
  ['gh', 'https://www.parliament.gh/members'],
  ['ng', 'https://www.nass.gov.ng/mps/members'],
  ['cl', 'https://www.camara.cl/diputados/diputados.aspx'],
  ['lk', 'https://www.parliament.lk/en/members-of-parliament/mp-listing']
]) {
  assert.ok(finderHtml.includes(`<option value="${code}">`));
  assert.ok(finderHtml.includes(`data-countries="${code}" data-levels="national"><a href="${url}"`));
}
class Element {
  constructor(id) { this.id=id; this.value=''; this.hidden=false; this.listeners={}; this.children=[]; this.selectedIndex=0; this.attributes={}; }
  addEventListener(type, fn) { this.listeners[type]=fn; }
  appendChild(child) { this.children.push(child); if (this.children.length===1) this.value=child.value; }
  removeAttribute(key) { delete this.attributes[key]; if(key==='href') this.href=''; }
  focus() { this.focused=true; }
  select() { this.selected=true; }
  trigger(type) { if(this.listeners[type]) this.listeners[type]({target:this}); }
}
const ids = ['finderCountry','finderLevel','finderAdvice','noDirectorySuggestion','contactResultsLink','openContactResults','public-contact-register','advancedComposer','composer','composerPlace','composerRecipient','composerStage','composerSubject','composerMessage','composerStatus','composerTemplateStatus','composeEmail','clearComposer','selectComposerMessage'];
const elements=Object.fromEntries(ids.map(id=>[id,new Element(id)]));
const directory = (countries,levels) => ({dataset:{countries,levels},hidden:false});
const directories=[directory('us','local state national'),directory('ca','national'),directory('de eu','regional'),directory('ca','state'),directory('gb','local'),directory('au','state'),directory('gh','national'),directory('ng','national')];
const contacts=[{dataset:{contactCountries:'us',contactLevels:'local'},hidden:false},{dataset:{contactCountries:'mx',contactLevels:'local'},hidden:false},{dataset:{contactCountries:'global',contactLevels:'global'},hidden:false},{dataset:{contactCountries:'br',contactLevels:'local',contactState:'retired'},hidden:false}];
const document={getElementById:id=>elements[id],createElement:()=>new Element('option'),querySelectorAll:selector=>selector==='[data-directory]'?directories:contacts};
async function run() {
  let acceptChange=false, confirmations=0;
  const window={confirm:()=>{confirmations++;return acceptChange;}};
  const context={document,window,fetch:async (...args)=>{calls.push(args); return {ok:true,json:async()=>templates};},encodeURIComponent,Error};
  vm.runInNewContext(fs.readFileSync('assets/representative-composer-v16.js','utf8'),context);
  await new Promise(resolve=>setImmediate(resolve));
  const e=elements;
  assert.equal(e.composer.hidden,false);
  assert.equal(e.finderCountry.disabled,false);
  assert.equal(e.finderLevel.disabled,false);
  assert.match(e.finderAdvice.textContent,/Choose a country and level/);
  assert.ok(directories.every(item=>!item.hidden));
  assert.equal(e.noDirectorySuggestion.hidden,true);
  assert.equal(calls.length,0);
  e.advancedComposer.open=true;e.advancedComposer.trigger('toggle');
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(calls.map(x=>x[0]),['/assets/outreach-templates-v5.json']);
  e.advancedComposer.open=false;e.advancedComposer.trigger('toggle');
  e.advancedComposer.open=true;e.advancedComposer.trigger('toggle');
  assert.equal(calls.length,1);
  assert.equal(calls[0][1].credentials,'omit');
  const originalStage=e.composerStage.value;
  e.composerMessage.value='A draft I want to keep';
  e.composerStage.value=templates.templates[1].id;
  e.composerStage.trigger('change');
  assert.equal(confirmations,1);
  assert.equal(e.composerStage.value,originalStage);
  assert.equal(e.composerMessage.value,'A draft I want to keep');
  acceptChange=true;
  e.composerStage.value=templates.templates[1].id;
  e.composerStage.trigger('change');
  assert.equal(confirmations,2);
  assert.equal(e.composerMessage.value,templates.templates[1].paragraphs.join('\n\n'));
  e.finderCountry.value='ca';e.finderLevel.value='national';e.finderCountry.trigger('change');
  assert.match(e.finderAdvice.textContent,/1 starting point shown/);
  assert.match(e.finderAdvice.textContent,/may not cover your community/);
  assert.equal(directories[0].hidden,true);
  assert.equal(directories[1].hidden,false);
  assert.equal(e.noDirectorySuggestion.hidden,true);
  e.finderLevel.value='state';e.finderLevel.trigger('change');
  assert.equal(directories[1].hidden,true);
  assert.equal(directories[3].hidden,false);
  e.finderCountry.value='gb';e.finderLevel.value='local';e.finderCountry.trigger('change');
  assert.equal(directories[4].hidden,false);
  e.finderCountry.value='de';e.finderLevel.value='regional';e.finderCountry.trigger('change');
  assert.equal(directories[2].hidden,false);
  for (const [code,index] of [['gh',6],['ng',7]]) {
    e.finderCountry.value=code; e.finderLevel.value='national'; e.finderCountry.trigger('change');
    assert.equal(directories[index].hidden,false);
    assert.match(e.finderAdvice.textContent,/1 starting point shown/);
    e.finderLevel.value='local'; e.finderLevel.trigger('change');
    assert.ok(directories.every(item=>item.hidden), `${code} should not claim a local office`);
  }
  e.finderCountry.value='us';e.finderLevel.value='local';e.finderCountry.trigger('change');
  assert.equal(contacts[0].hidden,false);assert.equal(e.noDirectorySuggestion.hidden,true);
  e.finderCountry.value='mx';e.finderLevel.value='local';e.finderCountry.trigger('change');
  assert.equal(contacts[1].hidden,false);assert.equal(e.noDirectorySuggestion.hidden,true);
  assert.equal(e.contactResultsLink.hidden,false);
  e.openContactResults.trigger('click');assert.equal(e['public-contact-register'].open,true);
  assert.match(e.finderAdvice.textContent,/public office record/);
  for (const place of ['', 'us', 'other']) {
    e.finderCountry.value=place;e.finderLevel.value='global';e.finderCountry.trigger('change');
    assert.equal(contacts[2].hidden,false);assert.equal(e.noDirectorySuggestion.hidden,true);
    assert.match(e.finderAdvice.textContent,/public office record/);
  }
  e.finderCountry.value='br';e.finderLevel.value='local';e.finderCountry.trigger('change');
  assert.equal(contacts[3].hidden,true);assert.equal(e.noDirectorySuggestion.hidden,false);
  assert.equal(e.contactResultsLink.hidden,true);
  e.finderCountry.value='other';e.finderLevel.value='local';e.finderCountry.trigger('change');
  assert.match(e.finderAdvice.textContent,/No directory is listed/);
  assert.match(e.finderAdvice.textContent,/Can’t find your area/);
  assert.ok(directories.every(item=>item.hidden));
  assert.equal(e.noDirectorySuggestion.hidden,false);
  e.composerRecipient.value='office@example.gov';e.composerPlace.value='Example Town';
  e.composerSubject.value='A subject';e.composerMessage.value='Hello';
  e.composerRecipient.trigger('input');
  assert.equal(e.composeEmail.hidden,false);
  const uri=new URL(e.composeEmail.href);
  assert.equal(uri.protocol,'mailto:');
  assert.equal(decodeURIComponent(uri.pathname),'office@example.gov');
  assert.equal(uri.searchParams.get('subject'),'A subject');
  assert.equal(uri.searchParams.get('body'),'Hello\n\nCommunity or region: Example Town');
  e.composerRecipient.value='office@example.gov%0Abcc:other@example.org';e.composerRecipient.trigger('input');
  assert.equal(e.composeEmail.hidden,true);
  e.composerRecipient.value='office@example.gov';e.composerMessage.value='a'.repeat(1900);e.composerMessage.trigger('input');
  assert.equal(e.composeEmail.hidden,true);
  assert.match(e.composerStatus.textContent,/too long/);
  e.selectComposerMessage.trigger('click');
  assert.equal(e.composerMessage.focused,true);
  assert.equal(e.composerMessage.selected,true);
  assert.match(e.composerStatus.textContent,/copy the subject, recipient and community separately/);
  e.clearComposer.trigger('click');
  for(const id of ['finderCountry','composerPlace','composerRecipient','composerSubject','composerMessage']) assert.equal(e[id].value,'');
  assert.equal(e.composeEmail.hidden,true);
  assert.equal(calls.length,1);
  const fallback=Object.fromEntries(ids.map(id=>[id,new Element(id)]));
  const fallbackDocument={getElementById:id=>fallback[id],createElement:()=>new Element('option'),querySelectorAll:()=>[]};
  vm.runInNewContext(fs.readFileSync('assets/representative-composer-v16.js','utf8'),{
    document:fallbackDocument,window,fetch:async()=>{throw new Error('offline');},encodeURIComponent,Error
  });
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(fallback.composer.hidden,false);
  fallback.advancedComposer.open=true;fallback.advancedComposer.trigger('toggle');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(fallback.composerStage.disabled,true);
  assert.match(fallback.composerTemplateStatus.textContent,/Write your own subject and message/);
  fallback.composerRecipient.value='office@example.gov';
  fallback.composerSubject.value='A subject';
  fallback.composerMessage.value='A manually written message';
  fallback.composerMessage.trigger('input');
  assert.equal(fallback.composeEmail.hidden,false);
  assert.equal(new URL(fallback.composeEmail.href).searchParams.get('body'),'A manually written message');
  fallback.clearComposer.trigger('click');
  assert.equal(fallback.composerMessage.value,'');
  assert.equal(fallback.composeEmail.hidden,true);
  console.log('Representative composer privacy and draft checks passed.');
}
run().catch(error=>{console.error(error);process.exitCode=1;});

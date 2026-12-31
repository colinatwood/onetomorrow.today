const fs = require("node:fs");
const assert = require("node:assert/strict");
const read = file => fs.readFileSync(file,"utf8");
const text = JSON.parse(read("script.js").split("const copy = ")[1].split(";\n  const translations")[0]);
assert.equal(Object.keys(text).length,20);
for(const row of Object.values(text)){
  assert.equal(row.length,text.en.length);
  assert.ok(row.every(value=>value.trim()));
}
const used = new Set();
for(const file of fs.readdirSync(".").filter(f=>f.endsWith(".html"))){
  const html = read(file);
  const nav = html.match(/<nav class="site-nav"[^>]*>(.*?)<\/nav>/s)[1];
  assert.deepEqual(Array.from(nav.matchAll(/href="([^"]+)"/g),m=>m[1]),["/today","/tomorrow","/future"],file);
  assert.doesNotMatch(html,/<footer\b/i);
  assert.match(html,/class="header-options"/);
  assert.match(html,/data-share-page/);
  assert.match(html,/<div class="header-primary">[\s\S]*?data-share-page[\s\S]*?class="header-options"[\s\S]*?href="\/transparency"[\s\S]*?<\/details><\/div><nav class="site-nav"/);
  assert.match(html,/class="header-action-label share-label" data-i18n="share_page"/);
  assert.match(html,/data-i18n="menu_title"/);
  assert.doesNotMatch(html,/<a[^>]*href="\/join"/i);
  for(const [,id,value] of html.matchAll(/<span data-copy="(\d+)">([^<]+)<\/span>/g)){
    assert.equal(value,text.en[id],file);
    used.add(Number(id));
  }
  if(html.includes('class="core"')){
    if(file==='index.html'){
      assert.doesNotMatch(html,/id="note"|id="copyNote"/);
      assert.match(html,/href="\/start-here#invite"/);
    }else assert.ok(html.includes(text.en[12]));
    assert.doesNotMatch(html,/<form\b|<iframe\b|<script[^>]+src="https?:/i);
    for(const lang of Object.keys(text))assert.ok(html.includes('value="'+lang+'"'));
  }
}
used.add(12);used.add(40);
assert.ok(used.size > 40);
const actions=JSON.parse(read("assets/government-actions-v4.json"));
assert.ok(actions.records.length>0);
assert.equal(new Set(actions.records.map(record=>record.id)).size,actions.records.length);
for(const record of actions.records){
  assert.ok(record.source_url.startsWith("https://"));
  assert.ok(record.implementation && record.outcome && record.open_question && record.last_reviewed);
  assert.ok(["independent_action","outreach_response"].includes(record.record_type));
  if(record.record_type==="independent_action") assert.ok(record.one_tomorrow_connection);
  if(record.suggested_recheck) assert.ok(read('government-tracker.html').includes('Suggested recheck after '+record.suggested_recheck+'; no reviewer or review is scheduled.'));
}
const outreach=JSON.parse(read("assets/outreach-templates-v5.json"));
const outreachPage=read("outreach-templates.html");
const outreachText=read("assets/representative-templates-v5.txt");
assert.equal(new Set(outreach.templates.map(template=>template.id)).size,outreach.templates.length);
for(const template of outreach.templates){
  assert.ok(outreachPage.includes('id="'+template.id+'"'));
  assert.ok(outreachText.includes(template.subject));
}
for(const level of outreach.levels) assert.ok(outreachText.includes(level.wording));
assert.doesNotMatch(outreachPage,/<form\b/i);
const tracker=read("government-tracker.html");
const previousActions=JSON.parse(read("assets/government-actions-v1.json"));
const priorSnapshot=JSON.parse(read("assets/government-actions-v2.json"));
const immediatePrior=JSON.parse(read("assets/government-actions-v3.json"));
assert.deepEqual(actions.records.map(r=>r.id),immediatePrior.records.map(r=>r.id));
for(const record of actions.records){
 const before=immediatePrior.records.find(r=>r.id===record.id);
 if(record.id!=="ca-ontario-ai-directive-2024") assert.deepEqual(record,before);
 else {
   for(const key of ["action_date","stage","outcome","one_tomorrow_connection","record_type","last_reviewed","source_url","action"]) assert.equal(record[key],before[key]);
   assert.match(record.implementation,/three self-reported internal tools/);
   assert.match(record.implementation,/not comprehensive coverage/);
   assert.match(record.review_note,/actual rollout and results are not verified/);
   assert.equal(record.supporting_sources.length,before.supporting_sources.length+2);
 }
}

assert.deepEqual(actions.records.map(r=>r.id),priorSnapshot.records.map(r=>r.id));
for(const record of actions.records){
 const before=priorSnapshot.records.find(r=>r.id===record.id);
 for(const key of ["action_date","stage","outcome","one_tomorrow_connection","record_type"])assert.equal(record[key],before[key]);
 if(!["un-general-assembly-78-265","in-tamil-nadu-ai-policy-2020","ca-ontario-ai-directive-2024"].includes(record.id))assert.deepEqual(record,before);
 if(record.id==="ca-ontario-ai-directive-2024")assert.equal(record.last_reviewed,before.last_reviewed);
}
assert.deepEqual(actions.records.map(r=>r.id),previousActions.records.map(r=>r.id),"Preserve stable record anchors");
assert.match(tracker,/Latest review:<\/strong> 29 December 2026/);
assert.match(tracker,/href="\/assets\/government-actions-v4.json"/);
for(const record of actions.records) {
  for(const source of record.supporting_sources || []) {
    const url=new URL(source.url);
    assert.equal(url.protocol,"https:");
    assert.equal(url.username+url.password,"");
    assert.ok(tracker.includes('href="'+source.url.replaceAll('&','&amp;')+'" referrerpolicy="no-referrer"'));
  }
  if(record.review_note) assert.ok(tracker.includes(record.review_note.replaceAll('&','&amp;')));
}
const colorado=actions.records.find(r=>r.id==="us-co-admt-2026");
assert.match(colorado.implementation,/January 1, 2027/);
assert.match(colorado.implementation,/January 14, 2027/);
assert.equal(colorado.suggested_recheck,"2027-01-15");
for(const id of ["un-general-assembly-78-265","ca-ontario-ai-directive-2024","in-tamil-nadu-ai-policy-2020"]) {
  const record=actions.records.find(r=>r.id===id);
  assert.equal(record.last_reviewed,id==="ca-ontario-ai-directive-2024"?previousActions.records.find(r=>r.id===id).last_reviewed:"2026-12-29");
  assert.ok(record.review_note);
}
for(const record of actions.records) assert.ok(tracker.includes('id="'+record.id+'"'));
for(const level of new Set(actions.records.map(record=>record.level))) assert.ok(tracker.includes(">"+level+"</h2>"));
assert.match(tracker,/No responses to OneTomorrow outreach are recorded/);
assert.doesNotMatch(tracker,/<form\b/i);
const localGuide = read("local-government.html");
assert.match(localGuide, /public records/i);
assert.match(localGuide, /initial effort focused on local outreach/i);
assert.match(localGuide, /Ordinary sharing does not measure who shares or visits/i);
assert.match(read("start-here.html"), /href="\/local-government"/);
assert.ok(fs.existsSync("assets/local-outreach-guide-v3.txt"));
assert.ok(fs.existsSync("assets/local-outreach-guide-v4.txt"));
assert.ok(fs.existsSync("assets/local-action-next-step-v1.txt"));
assert.ok(fs.existsSync("assets/local-outreach-guide-v5.txt"));
assert.ok(fs.existsSync("assets/local-outreach-guide-v6.txt"));
assert.ok(fs.existsSync("assets/local-action-next-step-v2.txt"));
assert.ok(fs.existsSync("assets/local-action-next-step-v3.txt"));
assert.ok(fs.existsSync("assets/local-outreach-guide-v7.txt"));
assert.ok(fs.existsSync("assets/local-outreach-guide-v8.txt"));
assert.ok(fs.existsSync("assets/local-outreach-guide-v9.txt"));
assert.ok(fs.existsSync("assets/local-action-next-step-v5.txt"));
assert.ok(fs.existsSync("assets/local-action-next-step-v6.txt"));
assert.match(localGuide,/\/assets\/local-action-next-step-v6\.txt/);
assert.match(localGuide,/id="recordNextStep"/);
assert.match(localGuide,/id="portlandEvidence"/);
assert.match(localGuide,/id="participateLocally"/);
assert.match(localGuide,/id="decisionEvidenceTitle"/);
const {execFileSync} = require("node:child_process");
const vm = require("node:vm");
const source = read("script.js");
const prefix = source.slice(0,source.indexOf("  function getStored"));
const context = {document:{getElementById:()=>null}};
vm.runInNewContext(prefix + "globalThis.available = Object.keys(translations);globalThis.noticeLocales = Object.keys(partialNotices);})();",context);
assert.deepEqual([...context.available].sort(),Object.keys(text).sort(),"every content language must be selectable");
assert.deepEqual([...context.noticeLocales].sort(),Object.keys(text).filter(language=>language!=='en').sort(),"every translated core language needs a draft-coverage notice");
const freshCoverage = JSON.parse(execFileSync(process.execPath,["tools/report-language-coverage.js"],{encoding:"utf8"}));
assert.deepEqual(JSON.parse(read("docs/LANGUAGE_COVERAGE.json")),freshCoverage,"refresh language coverage report after changing translations");
for (const language of freshCoverage.languages.filter(x=>x.declaredStatus==="partial")) {
  if(!["bn","ru","ja","ur","vi","ar-EG","mr","te","pcm","ha"].includes(language.language)) assert.ok(language.englishFallbackIndices.length>0, language.language);
  else if(language.language!=="pcm") for(const index of used) assert.notEqual(text[language.language][index],text.en[index],language.language+" "+index);
  for (const index of language.englishFallbackIndices) assert.equal(text[language.language][index],text.en[index],language.language+" "+index);
}
console.log("Navigation and numbered language entries passed; translation quality and complete coverage require review.");

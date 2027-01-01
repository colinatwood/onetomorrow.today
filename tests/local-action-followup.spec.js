const {test,expect}=require('@playwright/test');
test('homepage and finder link to a clear response-based plan without sending or collecting',async({browser})=>{
 const ctx=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667},acceptDownloads:true});
 const requests=[];await ctx.route('**/*',route=>{const r=route.request();requests.push({url:r.url(),method:r.method(),body:r.postData()});if(new URL(r.url()).hostname!=='127.0.0.1')return route.abort();return route.continue()});
 const p=await ctx.newPage();try{
  await p.goto('http://127.0.0.1:4173/');
  await p.getByRole('link',{name:'Contact your representative'}).click();
  await expect(p).toHaveURL(/find-representatives$/);
  const nextLink=p.getByRole('link',{name:'After sending: next steps'});
  await expect(nextLink).toHaveAttribute('href','/local-government#afterContact');
  await nextLink.focus();
  await p.keyboard.press('Enter');
  await expect(p).toHaveURL(/local-government#afterContact$/);
  const panel=p.locator('.followup-panel');await expect(panel.getByRole('heading',{name:'After you send your email'})).toBeVisible();
  await expect(panel).toContainText('suggested interval, not an official deadline');await expect(panel).toContainText('7–14 days');
  await expect(panel.locator('.outcome-card')).toHaveCount(4);
  await expect(panel.getByRole('link',{name:'Download the private next-step worksheet (text)'})).toHaveAttribute('href','/assets/local-action-next-step-v6.txt');
  expect(await panel.locator('.followup-download').evaluate(n=>Boolean(n.compareDocumentPosition(document.querySelector('#participateLocally')) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await expect(p.locator('.page-hero')).toContainText('OneTomorrow does not send messages for you or receive your draft, recipient or reply.');
  for(const name of ['No reply yet','Referred elsewhere or unable to act','Discussion or meeting offered','Action proposed or approved'])await expect(panel.getByText(name,{exact:true})).toBeVisible();
  await panel.getByText('No reply yet',{exact:true}).click();
  await expect(panel).toContainText('No reply alone is not evidence of disagreement');
  const link=panel.getByRole('link',{name:'Open follow-up email'});await expect(link).toBeVisible();
  const u=new URL(await link.getAttribute('href'));expect(u.protocol).toBe('mailto:');expect(u.pathname).toBe('');expect([...u.searchParams.keys()]).toEqual(['subject','body']);
  await panel.getByText('Read or copy the follow-up draft',{exact:true}).click();
  const paras=await panel.locator('#no-reply .followup-draft p').allTextContents();expect(u.searchParams.get('subject')).toBe(paras[0].replace(/^Subject:\s*/,''));expect(u.searchParams.get('body')).toBe(paras.slice(1).join('\n\n'));
  await expect(panel.getByRole('heading',{name:'Make the next step measurable'})).toBeVisible();
  await expect(panel).toContainText('Example, not an existing pilot');
  await expect(panel).toContainText('Ready or hold?');await expect(panel).toContainText('ask for the missing evidence before proposing a trial');await expect(panel).toContainText('pause and review rather than expand');
  await expect(panel.locator('form,input,textarea')).toHaveCount(0);
  const downloadPromise=p.waitForEvent('download');await panel.getByRole('link',{name:'Download the private next-step worksheet (text)'}).click();const dl=await downloadPromise;expect(dl.suggestedFilename()).toBe('local-action-next-step-v6.txt');expect(await dl.failure()).toBeNull();await dl.delete();
  expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await p.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await p.goto('http://127.0.0.1:4173/find-representatives');await expect(p.getByRole('link',{name:'After sending: next steps'})).toHaveAttribute('href','/local-government#afterContact');
  expect(requests.every(r=>new URL(r.url).hostname==='127.0.0.1'&&r.method==='GET'&&r.body===null)).toBe(true);
 }finally{await ctx.close()}
});

test('participation choices and evidence guide are compact, keyboard-accessible and available without scripts',async({browser})=>{
 const fs=require('node:fs');
 const c=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667},acceptDownloads:true});
 const p=await c.newPage();const external=[];
 await c.route('**/*',route=>{const r=route.request();if(new URL(r.url()).hostname!=='127.0.0.1'){external.push({url:r.url(),method:r.method(),body:r.postData(),referrer:r.headers().referer});return route.fulfill({status:200,body:'Synthetic council guidance'});}return route.continue();});
 const sources=[
  ['Ask a question at a public meeting','https://www.valeofglamorgan.gov.uk/en/our_council/Council-Structure/Public-Participation-at-Council-Meetings.aspx','advance registration'],
  ['Bring a community group into the discussion','https://www.localgov.ie/services/community','Groups, rather than individuals'],
  ['Respond to an existing public consultation','https://www.westlanddc.govt.nz/have-your-say/consultations-engagement/','including contact details']
 ];
 try{
  for(const [i,[label,url,caveat]] of sources.entries()){
   await p.goto('http://127.0.0.1:4173/local-government#participateLocally');
   const cards=p.locator('.participation-card');
   await expect(cards).toHaveCount(3);await expect(p.locator('.participation-card[open]')).toHaveCount(0);
   await expect(p.locator('#participateLocally')).toBeVisible();
   await expect(p.getByRole('heading',{name:'Find a way to take part'})).toBeVisible();
   const summary=cards.locator('summary').filter({hasText:label});
   expect((await summary.boundingBox()).height).toBeGreaterThanOrEqual(44);
   await summary.focus();await p.keyboard.press('Enter');await expect(cards.nth(i)).toHaveAttribute('open','');
   await expect(cards.nth(i)).toContainText(caveat);
   await expect(cards.nth(i)).toContainText('Do:');
   const link=cards.nth(i).locator('a');await expect(link).toHaveAttribute('href',url);await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
   expect(external).toHaveLength(i);
   await link.click();await expect(p.locator('body')).toHaveText('Synthetic council guidance');
  }
  expect(external).toEqual(sources.map(r=>({url:r[1],method:'GET',body:null,referrer:undefined})));
  await p.goto('http://127.0.0.1:4173/local-government#decisionEvidenceTitle');
  const proof=p.locator('#decisionEvidence');await expect(proof).not.toHaveAttribute('open','');
  await proof.locator(':scope > summary').click();
  for(const stage of ['Proposed:','Approved:','Implemented:','Measured:'])await expect(proof.locator(':scope > ul').getByText(stage,{exact:true})).toBeVisible();
  await expect(proof).toContainText('record the result as unknown');
  await expect(proof).toContainText('explicit public acknowledgement');
  await expect(p.locator('.followup-panel form,.followup-panel input,.followup-panel textarea')).toHaveCount(0);
  const downloadPromise=p.waitForEvent('download');await p.getByRole('link',{name:'Download the private next-step worksheet (text)'}).click();const d=await downloadPromise;
  expect(d.suggestedFilename()).toBe('local-action-next-step-v6.txt');
  const worksheet=fs.readFileSync(await d.path(),'utf8');expect(worksheet).toContain('PUBLIC EVIDENCE CHECK');expect(worksheet).toContain('Missing evidence / unknown status');expect(worksheet).toContain('public-record rules');await d.delete();
 }finally{await c.close()}
});

test('open participation and evidence disclosures remain legible and accessible with enlarged mobile text',async({page})=>{
 const AxeBuilder=require('@axe-core/playwright').default;
 await page.setViewportSize({width:320,height:667});
 await page.goto('/local-government#participateLocally');
 const store=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');
 for(const summary of await page.locator('.participation-card summary,#decisionEvidence summary').all())await summary.click();
 await expect(page.locator('.participation-card[open]')).toHaveCount(3);
 const boxes=await page.locator('.participation-card a,.participation-card summary,#decisionEvidence summary').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
 for(const b of boxes){expect(b.left).toBeGreaterThanOrEqual(0);expect(b.right).toBeLessThanOrEqual(321);}
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(store);
 const results=await new AxeBuilder({page}).include('.followup-panel').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
 expect(results.violations.filter(v=>['serious','critical'].includes(v.impact))).toEqual([]);
});

const portlandSources=[
  'https://page.alertsense.com/content/1680/211483',
  'https://page.alertsense.com/content/1680/212626',
  'https://page.alertsense.com/content/1680/219884',
  'https://www.portlandmaine.gov/?contentId=b391509b-0bc7-4487-a931-ee81ff5f91aa',
  'https://script.google.com/a/macros/portlandmaine.gov/s/AKfycbxK57B_tVBOC6quEee_2nP1cGVJbMfmR8cZwbJVSiQejm1trYGPDuFCBDRD0mdCpqdyZg/exec'
 ];

// Each source handoff gets its own fresh no-script mobile page and timeout.
const portlandTest=test.extend({
 portland:async({browser},use)=>{
  const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667},acceptDownloads:true});
  const external=[];
  await context.route('**/*',route=>{
   const r=route.request();
   if(new URL(r.url()).hostname!=='127.0.0.1'){
    external.push({url:r.url(),method:r.method(),body:r.postData(),referrer:r.headers().referer});
    return route.fulfill({status:200,body:'Synthetic public record'});
   }
   return route.continue();
  });
  const page=await context.newPage();
  try{
   await page.goto('http://127.0.0.1:4173/local-government#decisionEvidence');
   const proof=page.locator('#decisionEvidence'),worked=page.locator('#portlandEvidence');
   await expect(proof).not.toHaveAttribute('open','');
   await expect(worked).toBeHidden();
   await proof.locator(':scope > summary').focus();await page.keyboard.press('Enter');
   await expect(worked).toBeVisible();
   expect(external).toEqual([]);
   await page.evaluate(()=>document.documentElement.style.fontSize='200%');
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
   await use({page,worked,external});
  }finally{await context.close()}
 }
});

portlandTest('Portland example differentiates actual stages and exposes exact public sources',async({portland:{worked,external}})=>{
 for(const phrase of [
  'Not a OneTomorrow project, partnership or selected pilot',
  'October 30 city agenda preview','November 2 decision','50 guests per night',
  'not an occupancy count','Order 99-26/27','$295,920',
  'Later approval, receipt and spending were not verified','Measured: unknown.','example, not sent'
 ])await expect(worked).toContainText(phrase);
 await expect(worked.locator('form,input,textarea')).toHaveCount(0);
 const links=worked.locator('a');await expect(links).toHaveCount(portlandSources.length);
 for(const [i,url] of portlandSources.entries()){
  await expect(links.nth(i)).toHaveAttribute('href',url);
  await expect(links.nth(i)).toHaveAttribute('referrerpolicy','no-referrer');
 }
 expect(external).toEqual([]);
});

for(const [i,url] of portlandSources.entries()){
 portlandTest(`Portland public source ${i+1} is visitor-initiated and private`,async({portland:{page,worked,external}})=>{
  const link=worked.locator('a').nth(i);
  await expect(link).toHaveAttribute('href',url);
  await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
  expect(external).toEqual([]);
  await link.click();await expect(page.locator('body')).toHaveText('Synthetic public record');
  expect(external).toEqual([{url,method:'GET',body:null,referrer:undefined}]);
 });
}

portlandTest('Portland worksheet preserves evidence limits in a private download',async({portland:{page,external}})=>{
 const dp=page.waitForEvent('download');await page.getByRole('link',{name:'Download the private next-step worksheet (text)'}).click();
 const d=await dp;const text=require('node:fs').readFileSync(await d.path(),'utf8');
 expect(d.suggestedFilename()).toBe('local-action-next-step-v6.txt');
 for(const snippet of ['WORKED EXAMPLE: PORTLAND','Measured: unknown','Order 99-26/27','illustration only, not sent'])expect(text).toContain(snippet);
 await d.delete();expect(external).toEqual([]);
});

test('missing or conflicting public records give a concrete private follow-up without automatic outreach',async({browser})=>{
 const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667},acceptDownloads:true});
 const calls=[];await context.route('**/*',route=>{const r=route.request();calls.push({url:r.url(),method:r.method(),body:r.postData()});return new URL(r.url()).hostname==='127.0.0.1'?route.continue():route.abort()});
 const page=await context.newPage();
 try{
  await page.goto('http://127.0.0.1:4173/local-government#afterContact');
  const next=page.locator('#recordNextStep');await expect(next).toBeHidden();
  const proposed=page.locator('#proposed-action');await proposed.locator('summary').click();
  await proposed.getByRole('link',{name:'check what the public record proves'}).click();
  const summary=page.locator('#decisionEvidenceTitle');await expect(summary).toBeVisible();await summary.focus();await page.keyboard.press('Enter');
  await expect(next).toBeVisible();await expect(next.locator('li')).toHaveCount(3);
  for(const phrase of ['decision number','separate decision','mark the disputed fact unknown','existing aggregate results, not personal data or new tracking','next public review date','Nothing is sent automatically'])await expect(next).toContainText(phrase);
  await expect(next.locator('form,input,textarea')).toHaveCount(0);
  const link=next.getByRole('link',{name:'Open public-record question'});await expect(link).toBeVisible();
  const u=new URL(await link.getAttribute('href'));expect(u.protocol).toBe('mailto:');expect(u.pathname).toBe('');expect([...u.searchParams.keys()]).toEqual(['subject','body']);
  await next.getByText('Read or copy the question',{exact:true}).click();const paras=await next.locator('#recordQuestionText p').allTextContents();
  expect(paras[0]).toBe('Subject: '+u.searchParams.get('subject'));expect(paras.slice(1).join('\n\n')).toBe(u.searchParams.get('body'));await expect(next.locator('[data-copy-local-draft]')).toHaveCount(2);for(const control of await next.locator('[data-copy-local-draft]').all())await expect(control).toBeHidden();
  const before=await page.evaluate(()=>document.documentElement.scrollWidth);
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  expect(before).toBeLessThanOrEqual(320);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const fs=require('node:fs');
  for(const [label,name] of [['Download the private next-step worksheet (text)','local-action-next-step-v6.txt'],['Download this outreach guide','local-outreach-guide-v9.txt']]){
   const promise=page.waitForEvent('download');await page.getByRole('link',{name:label,exact:true}).click();
   const file=await promise;expect(file.suggestedFilename()).toBe(name);const text=fs.readFileSync(await file.path(),'utf8');
   expect(text).toContain('disputed fact unknown');expect(text).toContain('new tracking');await file.delete();
  }
  expect(calls.every(r=>new URL(r.url).hostname==='127.0.0.1'&&r.method==='GET'&&r.body===null)).toBe(true);
 }finally{await context.close()}
});


test('worked review example distinguishes a target from actual results and does not average away harm',async({browser})=>{
 const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});
 const requests=[];await context.route('**/*',route=>{const r=route.request();requests.push({url:r.url(),method:r.method(),body:r.postData()});return new URL(r.url()).hostname==='127.0.0.1'?route.continue():route.abort()});
 const page=await context.newPage();
 try{
  await page.goto('http://127.0.0.1:4173/local-government#afterContact');
  const link=page.getByRole('link',{name:'See a worked example: when faster responses are not enough to continue'});
  await expect(link).toHaveAttribute('href','/decision-guide#exampleTitle');
  await link.focus();await page.keyboard.press('Enter');await expect(page).toHaveURL(/decision-guide#exampleTitle$/);
  const ex=page.locator('[aria-labelledby="exampleTitle"]');
  await expect(ex.getByRole('heading',{name:'Try an illustrative example'})).toBeVisible();
  for(const text of ['fictional exercise using invented numbers','not recommended universal limits','100 requests and all 100 responses checked','70 within two working days and 2 significant errors','90 within two working days and 6 significant errors','not tested; its results are unknown','Decision: pause, not expand','speed target was met, but the error limit was exceeded','restore the prior accessible process','do not prove what caused the change','hold before starting','no participant details or new tracking'])await expect(ex).toContainText(text);
  await expect(ex.locator('form,input,textarea,button')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(requests.every(r=>new URL(r.url).hostname==='127.0.0.1'&&r.method==='GET'&&r.body===null)).toBe(true);
 }finally{await context.close()}
});

test('meeting response leads directly to a private, adaptable public question',async({browser})=>{
 const c=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667},acceptDownloads:true,reducedMotion:'reduce'});
 const p=await c.newPage(),requests=[];await c.route('**/*',r=>{const req=r.request();requests.push({url:req.url(),method:req.method(),body:req.postData()});return new URL(req.url()).hostname==='127.0.0.1'?r.continue():r.abort()});
 try{
  await p.goto('http://127.0.0.1:4173/local-government#afterContact');
  const meeting=p.locator('#meeting');await meeting.locator('summary').focus();await p.keyboard.press('Enter');
  const link=meeting.getByRole('link',{name:'prepare a question for a public meeting'});await expect(link).toHaveAttribute('href','#publicMeetingQuestion');
  await link.focus();await p.keyboard.press('Enter');await expect(p).toHaveURL(/#publicMeetingQuestion$/);
  const summary=p.locator('#publicMeetingQuestion');await expect(summary).toBeInViewport({ratio:1});await summary.focus();await p.keyboard.press('Enter');
  const card=summary.locator('..');await expect(card).toHaveAttribute('open','');
  await expect(card.locator('#publicMeetingDraft')).toBeInViewport({ratio:1});
  for(const phrase of ['[public issue or agenda item]','Which part is still open to public input?','Who can decide, and when can residents review the decision and its results?','Speak for yourself unless others have agreed','if public questions are not allowed','what remains unanswered','private notes on your own device'])await expect(card).toContainText(phrase);
  await p.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const fs=require('node:fs');
  for(const [label,file] of [['Download the private next-step worksheet (text)','local-action-next-step-v6.txt'],['Download this outreach guide','local-outreach-guide-v9.txt']]){
   const pending=p.waitForEvent('download');await p.getByRole('link',{name:label,exact:true}).click();const d=await pending;expect(d.suggestedFilename()).toBe(file);
   const text=fs.readFileSync(await d.path(),'utf8').replace(/\s+/g,' ');expect(text).toContain('Which part is still open to public input? Who can decide, and when can residents review the decision and its results?');expect(text).toContain('Speak for yourself unless others have agreed');await d.delete();
  }
  expect(requests.every(r=>new URL(r.url).hostname==='127.0.0.1'&&r.method==='GET'&&r.body===null)).toBe(true);
 }finally{await c.close()}
});

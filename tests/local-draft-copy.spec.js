const {test,expect}=require('@playwright/test');
const cases=[
 ['/local-government#afterContact','followupMailto','Copy message for follow-up','followupLocalCopyStatus'],
 ['/local-government#decisionEvidence','recordQuestionMailto','Copy message for public-record question','recordQuestionCopyStatus'],
 ['/find-representatives','quickMailto','Copy message','quickLocalCopyStatus']
];
async function reveal(page,path){
 await page.goto("about:blank");
 await page.goto(path);
 if(path.includes('#decisionEvidence')){await page.locator('#decisionEvidence > summary').click();}
 else if(path.includes('/local-government')){
  await page.locator('#no-reply > summary').click();
 }
}
test('static initial, follow-up and finder email copy is exact and private, only on a click',async({page,context})=>{
 await context.grantPermissions(['clipboard-read','clipboard-write']);
 const external=[];await context.route('**/*',route=>{
  const req=route.request();if(new URL(req.url()).hostname!=='127.0.0.1'||req.method()!=='GET'||req.postData()!==null){external.push(req.url());return route.abort()}return route.continue()
 });
 for(const [path,source,label,status] of cases){
  await page.setViewportSize({width:320,height:667});await reveal(page,path);
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  const store=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
  if(source==='followupMailto')await expect(page.locator('#followupDraftText')).not.toHaveAttribute('open','');
  if(source==='recordQuestionMailto')await expect(page.locator('#recordQuestionText')).not.toHaveAttribute('open','');
  if(source==='quickMailto'){await page.selectOption('#finderCountry','dk');await expect(page.locator('#quickLocalRoutes li:visible')).toHaveCount(1);await expect(page.locator('#quickDraftText')).not.toHaveAttribute('open','');}
  await page.evaluate(()=>navigator.clipboard.writeText('synthetic unchanged'));
  const button=page.getByRole('button',{name:label});await expect(button).toBeVisible();await expect(button).toBeEnabled();
  expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe('synthetic unchanged');
  const draft=new URL(await page.locator('#'+source).getAttribute('href'));expect(draft.pathname).toBe('');
  await button.focus();await page.keyboard.press('Enter');
  await expect(page.locator('#'+status)).toContainText('Message copied.');
  expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe(draft.searchParams.get('body'));
  const subject=page.locator('[data-copy-local-draft="'+source+'"][data-copy-local-field="subject"]');
  await expect(subject).toBeVisible();await expect(subject).toBeEnabled();
  expect((await subject.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await subject.focus();await page.keyboard.press('Enter');await expect(page.locator('#'+status)).toContainText('Subject copied.');
  expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe(draft.searchParams.get('subject'));
  expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(store);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
 }
 expect(external).toEqual([]);
});
test('copy denial is truthful; readable text and mailto remain, no clipboard read',async({page})=>{
 await page.addInitScript(()=>{
  window.copyAttempt=0;window.readAttempt=0;
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{window.copyAttempt++;throw Error('denied')},readText:()=>{window.readAttempt++;throw Error('must not read')}}})
 });
 for(const [path,source,label,status] of cases){
  await reveal(page,path);
  const button=page.getByRole('button',{name:label});await expect(button).toBeVisible();
  expect(await page.evaluate(()=>window.copyAttempt)).toBe(0);
  await button.click();await expect(page.locator('#'+status)).toContainText('Could not copy.');
  await expect(page.locator('#'+source)).toBeVisible();
  if(source==='quickMailto')await expect(page.locator('#quickDraftText')).toHaveAttribute('open','');
  if(source==='followupMailto')await expect(page.locator('#followupDraftText')).toHaveAttribute('open','');
  if(source==='recordQuestionMailto')await expect(page.locator('#recordQuestionText')).toHaveAttribute('open','');
  await page.locator('[data-copy-local-draft="'+source+'"][data-copy-local-field="subject"]').click();
  await expect(page.locator('#'+status)).toContainText('Could not copy.');
  expect(await page.evaluate(()=>[window.copyAttempt,window.readAttempt])).toEqual([2,0]);
 }
});
test('blocked script and absent clipboard both leave copy hidden and native mailto usable',async({browser})=>{
 for(const mode of ['nojs','blocked','absent']){
  const ctx=await browser.newContext({javaScriptEnabled:mode!=='nojs',viewport:{width:320,height:667}});
  try{
   if(mode==='blocked')await ctx.route('**/assets/local-draft-copy-v*.js',r=>r.abort());
   if(mode==='absent')await ctx.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined}));
   const p=await ctx.newPage();
   for(const [path,source,label] of cases){
    await p.goto('http://127.0.0.1:4173'+path);
    if(path.includes('#decisionEvidence')){await p.locator('#decisionEvidence > summary').click();}else if(path.startsWith('/local-government')){await p.locator('#no-reply > summary').click()}
    for(const b of await p.locator('[data-copy-local-draft="'+source+'"]').all())await expect(b).toBeHidden();await expect(p.locator('#'+source)).toBeVisible();
    await expect(p.locator('#'+source)).toHaveAttribute('href',/^mailto:\?subject=/);
    {const detail=p.locator({quickMailto:'#quickDraftText',followupMailto:'#followupDraftText',recordQuestionMailto:'#recordQuestionText'}[source]);await expect(detail).not.toHaveAttribute('open','');await detail.locator('summary').focus();await p.keyboard.press('Enter');await expect(detail).toHaveAttribute('open','');const paras=await detail.locator('p').allTextContents();const href=new URL(await p.locator('#'+source).getAttribute('href'));expect(paras[0]).toBe('Subject: '+href.searchParams.get('subject'));expect(paras.slice(1).join('\n\n')).toBe(href.searchParams.get('body'));}
    expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
   }
  }finally{await ctx.close()}
 }
});

test('finder contact-form disclosure copies exact individual fields only on explicit keyboard action',async({page,context})=>{
 await context.grantPermissions(['clipboard-read','clipboard-write']);
 const external=[];await context.route('**/*',route=>{const r=route.request();if(new URL(r.url()).hostname!=='127.0.0.1'||r.method()!=='GET'||r.postData()!==null){external.push(r.url());return route.abort()}return route.continue()});
 await page.setViewportSize({width:320,height:667});await page.goto('/find-representatives');
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');
 const initial=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
 const mail=page.locator('#quickMailto'),href=await mail.getAttribute('href'),draft=new URL(href);
 expect(draft.pathname).toBe('');
 await page.selectOption('#finderCountry','it');await page.selectOption('#finderRegion','emilia-romagna');
 const detail=page.locator('#quickDraftText'),subject=page.getByRole('button',{name:'Copy subject',exact:true}),body=page.getByRole('button',{name:'Copy message',exact:true});
 await expect(detail).not.toHaveAttribute('open','');await expect(subject).toBeVisible();await expect(body).toBeVisible();
 await page.evaluate(()=>navigator.clipboard.writeText('unchanged'));
 await detail.locator('summary').focus();await page.keyboard.press('Enter');
 await expect(detail).toContainText('Use the office’s own contact form');expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe('unchanged');
 for(const [button,key,confirmation] of [[subject,'subject','Subject copied.'],[body,'body','Message copied.']]){
  await expect(button).toBeVisible();await expect(button).toBeEnabled();expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await button.focus();await page.keyboard.press('Enter');await expect(page.locator('#quickLocalCopyStatus')).toContainText(confirmation);
  expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe(draft.searchParams.get(key));
 }
 await expect(mail).toHaveAttribute('href',href);
 expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(initial);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);expect(external).toEqual([]);
});

test('individual field copy denial and scriptless official-form instructions stay usable',async({page,browser})=>{
 await page.addInitScript(()=>{window.copyAttempt=0;window.readAttempt=0;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{window.copyAttempt++;throw Error('denied')},readText:()=>{window.readAttempt++;throw Error('must not read')}}})});
 await page.goto('/find-representatives');await page.locator('#quickDraftText > summary').click();
 for(const label of ['Copy subject','Copy message']){
  await page.getByRole('button',{name:label,exact:true}).click();await expect(page.locator('#quickLocalCopyStatus')).toContainText('Could not copy.');
  await expect(page.locator('#quickDraftText')).toHaveAttribute('open','');await expect(page.locator('#quickMailto')).toBeVisible();
 }
 expect(await page.evaluate(()=>[window.copyAttempt,window.readAttempt])).toEqual([2,0]);
 const c=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});try{
  const p=await c.newPage();await p.goto('http://127.0.0.1:4173/find-representatives');await p.locator('#quickDraftText > summary').focus();await p.keyboard.press('Enter');
  await expect(p.locator('#quickDraftText')).toContainText('select the text manually');await expect(p.locator('#quickDraftText')).toContainText('external sites have their own privacy rules');
  await expect(p.getByRole('button',{name:'Copy subject',exact:true})).toBeHidden();await expect(p.getByRole('button',{name:'Copy message',exact:true})).toBeHidden();
  const draft=new URL(await p.locator('#quickMailto').getAttribute('href')),paras=await p.locator('#quickDraftText p').allTextContents();expect(paras[0]).toBe('Subject: '+draft.searchParams.get('subject'));expect(paras.slice(1).join('\n\n')).toBe(draft.searchParams.get('body'));
  expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 }finally{await c.close()}
});

test('iOS native copy bypasses URI encoding and copies exact readable subject and body',async({browser})=>{
 const context=await browser.newContext({viewport:{width:375,height:667},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'});
 try{
  await context.addInitScript(()=>{
   window.nativeCopies=[];window.bridgeCalls=0;
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.bridgeCalls++;window.bridgeEncoded=encodeURI(text)}}});
   document.execCommand=command=>{const el=document.activeElement;window.nativeCopies.push({command,text:el.value,selected:el.value.substring(el.selectionStart,el.selectionEnd)});return true};
  });
  const page=await context.newPage();
  for(const [path,source,,status] of cases){
   await reveal(page,'http://127.0.0.1:4173'+path);
   const href=new URL(await page.locator('#'+source).getAttribute('href'));
   const initial=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
   for(const [field,key] of [['subject','subject'],['body','body']]){
    await page.locator('[data-copy-local-draft="'+source+'"][data-copy-local-field="'+field+'"]').tap();
    await expect(page.locator('#'+status)).toContainText('copied.');
    const copy=await page.evaluate(()=>window.nativeCopies.at(-1));
    expect(copy).toEqual({command:'copy',text:href.searchParams.get(key),selected:href.searchParams.get(key)});
    expect(copy.text).not.toMatch(/%20|%0A|%E2%80%99/);
   }
   expect(await page.evaluate(()=>window.bridgeCalls)).toBe(0);
   expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(initial);
   await page.evaluate(()=>document.execCommand=()=>false);
   await page.locator('[data-copy-local-draft="'+source+'"][data-copy-local-field="body"]').tap();
   await expect(page.locator('#'+status)).toContainText('Could not copy.');
   await expect(page.locator({quickMailto:'#quickDraftText',followupMailto:'#followupDraftText',recordQuestionMailto:'#recordQuestionText'}[source])).toHaveAttribute('open','');
   expect(await page.evaluate(()=>window.bridgeCalls)).toBe(0);
  }
 }finally{await context.close()}
});

test('copy text does not depend on percent-encoded mailto parameters',async({page,context})=>{
 await context.grantPermissions(['clipboard-read','clipboard-write']);
 await page.route('**/find-representatives',async route=>{
  const response=await route.fetch();const html=await response.text();
  await route.fulfill({response,body:html.replace(/(id="quickMailto" href=")([^"]+)"/,(_,prefix,url)=>prefix+url.replaceAll('%','%25')+'"')});
 });
 await page.goto('/find-representatives');
 const paras=await page.locator('#quickDraftText > p').allTextContents();
 await page.getByRole('button',{name:'Copy message',exact:true}).click();
 expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe(paras.slice(1).join('\n\n'));
 await page.getByRole('button',{name:'Copy subject',exact:true}).click();
 expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe(paras[0].slice(9));
});

const {test,expect}=require('@playwright/test');
const templates=require('../assets/outreach-templates-v5.json');
for(const outcome of ['success','failure','cleared']){
 test('slow template '+outcome+' never blocks or overwrites manual drafting',async({page})=>{
  const requests=[];page.on('request',req=>requests.push({url:req.url(),method:req.method(),body:req.postData()}));
  let release;const gate=new Promise(resolve=>{release=resolve});
  await page.route('**/assets/outreach-templates-v5.json',async route=>{
   await gate;
   if(outcome==='failure')return route.abort();
   return route.fulfill({json:templates});
  });
  await page.setViewportSize({width:320,height:667});
  await page.goto('/find-representatives',{waitUntil:'domcontentloaded'});
  await page.locator('#advancedDirectory > summary').click();
  await page.locator('#advancedComposer > summary').click();
  try{
   await expect(page.locator('#composer')).toBeVisible();
   await expect(page.locator('#composerStage')).toBeDisabled();
   await expect(page.getByRole('link',{name:'Download the local template'})).toBeVisible();
   await expect(page.locator('#composerTemplateStatus')).toContainText('you can write your own message now',{ignoreCase:true});
   await page.locator('#composerRecipient').fill('office@example.gov');
   await page.locator('#composerSubject').fill('Synthetic subject');
   await page.locator('#composerMessage').fill('Synthetic private draft');
   const draft=page.locator('#composeEmail');
   await expect(draft).toBeVisible();
   const href=await draft.getAttribute('href');
   if(outcome==='cleared')await page.locator('#clearComposer').click();
   release();
   if(outcome==='failure'){
    await expect(page.locator('#composerTemplateStatus')).toContainText('could not load');
    await expect(page.locator('#composerStage')).toBeDisabled();
   }else{
    await expect(page.locator('#composerStage')).toBeEnabled();
    await expect(page.locator('#composerStage')).toHaveValue('');
   }
   if(outcome==='cleared'){
    await expect(page.locator('#composerSubject')).toHaveValue('');
    await expect(page.locator('#composerMessage')).toHaveValue('');
    await expect(draft).toBeHidden();
   }else{
    await expect(page.locator('#composerSubject')).toHaveValue('Synthetic subject');
    await expect(page.locator('#composerMessage')).toHaveValue('Synthetic private draft');
    await expect(draft).toHaveAttribute('href',href);
    await expect(page.locator('#composerStatus')).toContainText('Draft ready');
   }
   expect(requests.every(r=>r.method==='GET'&&r.body===null&&!r.url.includes('Synthetic'))).toBe(true);
   expect(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))).not.toContain('Synthetic private draft');
  }finally{release()}
 });
}

test('after a delayed template arrives replacement requires an explicit choice',async({page})=>{
 let release;const gate=new Promise(resolve=>{release=resolve});
 await page.route('**/assets/outreach-templates-v5.json',async route=>{await gate;return route.fulfill({json:templates})});
 await page.goto('/find-representatives',{waitUntil:'domcontentloaded'});
  await page.locator('#advancedDirectory > summary').click();
  await page.locator('#advancedComposer > summary').click();
 try{
  await page.locator('#composerSubject').fill('A subject to keep');
  await page.locator('#composerMessage').fill('A message to keep');
  release();
  const select=page.locator('#composerStage');
  await expect(select).toBeEnabled();
  page.once('dialog',dialog=>dialog.dismiss());
  await select.selectOption(templates.templates[0].id);
  await expect(page.locator('#composerMessage')).toHaveValue('A message to keep');
  await expect(select).toHaveValue('');
  page.once('dialog',dialog=>dialog.accept());
  await select.selectOption(templates.templates[0].id);
  await expect(page.locator('#composerSubject')).toHaveValue(templates.templates[0].subject);
  await expect(page.locator('#composerMessage')).toHaveValue(templates.templates[0].paragraphs.join('\n\n'));
 }finally{release()}
});

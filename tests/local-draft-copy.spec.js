const {test,expect}=require('@playwright/test');
const cases=[
 ['/', 'initialLocalMailto','Copy suggested email','initialLocalCopyStatus'],
 ['/local-government#afterContact','followupMailto','Copy follow-up email','followupLocalCopyStatus']
];
async function reveal(page,path){
 await page.goto(path);
 if(path.startsWith('/local-government')){
  await page.locator('#no-reply > summary').click();
  await page.locator('#no-reply .followup-draft > summary').click();
 }
}
test('static initial and follow-up email copy is exact and private, only on a click',async({page,context})=>{
 await context.grantPermissions(['clipboard-read','clipboard-write']);
 const external=[];await context.route('**/*',route=>{
  const req=route.request();if(new URL(req.url()).hostname!=='127.0.0.1'||req.method()!=='GET'||req.postData()!==null){external.push(req.url());return route.abort()}return route.continue()
 });
 for(const [path,source,label,status] of cases){
  await page.setViewportSize({width:320,height:667});await reveal(page,path);
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  const store=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
  await page.evaluate(()=>navigator.clipboard.writeText('synthetic unchanged'));
  const button=page.getByRole('button',{name:label});await expect(button).toBeVisible();await expect(button).toBeEnabled();
  expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe('synthetic unchanged');
  const draft=new URL(await page.locator('#'+source).getAttribute('href'));expect(draft.pathname).toBe('');
  await button.focus();await page.keyboard.press('Enter');
  await expect(page.locator('#'+status)).toContainText('Copied. Paste into your own email');
  expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe('Subject: '+draft.searchParams.get('subject')+'\n\n'+draft.searchParams.get('body'));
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
  expect(await page.evaluate(()=>[window.copyAttempt,window.readAttempt])).toEqual([1,0]);
 }
});
test('blocked script and absent clipboard both leave copy hidden and native mailto usable',async({browser})=>{
 for(const mode of ['nojs','blocked','absent']){
  const ctx=await browser.newContext({javaScriptEnabled:mode!=='nojs',viewport:{width:320,height:667}});
  try{
   if(mode==='blocked')await ctx.route('**/assets/local-draft-copy-v1.js',r=>r.abort());
   if(mode==='absent')await ctx.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined}));
   const p=await ctx.newPage();
   for(const [path,source,label] of cases){
    await p.goto('http://127.0.0.1:4173'+path);
    if(path.startsWith('/local-government')){await p.locator('#no-reply > summary').click();await p.locator('#no-reply .followup-draft > summary').click()}
    await expect(p.locator('[data-copy-local-draft="'+source+'"]')).toBeHidden();await expect(p.locator('#'+source)).toBeVisible();
    await expect(p.locator('#'+source)).toHaveAttribute('href',/^mailto:\?subject=/);
    expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
   }
  }finally{await ctx.close()}
 }
});

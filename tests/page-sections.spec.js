const {test,expect}=require('@playwright/test');
const routes=['/today','/tomorrow','/future','/plan','/learn','/governance','/transparency','/government-tracker','/decision-guide','/conversation','/local-government','/why'];

test('long pages have one compact native section menu, valid destinations and phone-sized controls',async({page})=>{
 test.setTimeout(90000);
 for(const route of routes){
  await page.setViewportSize({width:320,height:568});
  await page.goto(route);
  const menu=page.locator('.page-sections');
  await expect(menu).toHaveCount(1);
  await expect(menu).not.toHaveAttribute('open','');
  const summary=menu.locator('summary');
  const collapsed=await summary.boundingBox();
  expect(collapsed.height,route).toBeGreaterThanOrEqual(44);
  expect(collapsed.height,route).toBeLessThanOrEqual(80);
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(menu).toHaveAttribute('open','');
  const links=menu.getByRole('link');
  expect(await links.count(),route).toBeGreaterThanOrEqual(5);
  for(const link of await links.all()){
   const href=await link.getAttribute('href');
   const target=page.locator(href);
   await expect(target).toHaveCount(1);
   await expect(target).toHaveAttribute('tabindex','-1');
   const box=await link.boundingBox();
   expect(box.height,route+href).toBeGreaterThanOrEqual(44);
   expect(box.x,route+href).toBeGreaterThanOrEqual(0);
   expect(box.x+box.width,route+href).toBeLessThanOrEqual(321);
  }
  const first=links.first();
  await page.keyboard.press('Tab');
  await expect(first).toBeFocused();
  const href=await first.getAttribute('href');
  await page.keyboard.press('Enter');
  await expect(page.locator(href)).toBeFocused();
  await expect(page).toHaveURL(new RegExp(href+'$'));
  await page.locator('.page-sections-return a').click();
  await expect(summary).toBeFocused();
  await expect(page).toHaveURL(/#page-sections$/);
 }
});

test('no script section menus and deep links remain usable at 320px',async({browser})=>{
 const ctx=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:568},reducedMotion:'reduce'});
 try{
  const p=await ctx.newPage();
  for(const route of routes){
   await p.goto('http://127.0.0.1:4173'+route);
   const menu=p.locator('.page-sections');
   await menu.locator('summary').click();
   const last=menu.getByRole('link').last();
   const href=await last.getAttribute('href');
   await last.click();
   await expect(p).toHaveURL(new RegExp(href+'$'));
   await expect(p.locator(href)).toBeFocused();
  }
 }finally{await ctx.close()}
});

test('expanded section navigation stays within the viewport with larger text',async({page})=>{
 await page.setViewportSize({width:320,height:568});
 await page.goto('/today');
 await page.locator('.header-options summary').click();
 await page.locator('[data-toggle="large-text"]').click();
 await page.keyboard.press('Escape');
 await page.locator('.page-sections summary').click();
 const boxes=await page.locator('.page-sections a').evaluateAll(els=>els.map(e=>e.getBoundingClientRect().toJSON()));
 for(const b of boxes){expect(b.left).toBeGreaterThanOrEqual(0);expect(b.right).toBeLessThanOrEqual(321);expect(b.height).toBeGreaterThanOrEqual(44);}
});

test('action guide downloads are available near the introduction without JavaScript',async({browser})=>{
 const ctx=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667},acceptDownloads:true});
 try{
  const page=await ctx.newPage();
  for(const [route,file] of [['/conversation','community-conversation-worksheet.txt'],['/decision-guide','adaptive-review-worksheet.txt'],['/local-government','local-outreach-guide-v4.txt']]){
   await page.goto('http://127.0.0.1:4173'+route);
   const link=page.locator(`a[href="/assets/${file}"][download]`);
   await expect(link).toHaveCount(1);
   await expect(page.locator('.hero').locator(`a[href="/assets/${file}"]`)).toBeVisible();
   const downloadPromise=page.waitForEvent('download');
   await link.click();
   const download=await downloadPromise;
   expect(download.suggestedFilename()).toBe(file);
   expect(await download.failure()).toBeNull();
   await download.delete();
   await expect(page.locator('.page-sections')).not.toHaveAttribute('open','');
  }
 }finally{await ctx.close()}
});

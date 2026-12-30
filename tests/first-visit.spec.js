const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
const core=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../script.js'),'utf8').split('const copy = ')[1].split(';\n  const translations')[0]);
const normalize=s=>s.replace(/\s+/gu,'');

test('first action and minimum-size header controls fit short English phone viewports',async({page})=>{
 for(const width of [320,375,430]){
  await page.setViewportSize({width,height:667});
  for(const route of ['/','/start-here','/direction']){
   await page.goto(route);await page.evaluate(()=>document.fonts.ready);
   const box=await page.locator('.lead .button').boundingBox();
   expect(box.y+box.height,`${route} on ${width}px`).toBeLessThanOrEqual(667);
   const header=await page.locator('.site-header').boundingBox();
   expect(header.height,`${route} phone header`).toBeLessThanOrEqual(200);
   const sizes=await page.locator('.site-header .site-nav a,.site-header .header-secondary>a,.site-header .share-button,.site-header .header-options summary').evaluateAll(els=>els.map(e=>[Math.round(e.getBoundingClientRect().width),Math.round(e.getBoundingClientRect().height)]));
   for(const [w,h] of sizes){expect(w).toBeGreaterThanOrEqual(44);expect(h).toBeGreaterThanOrEqual(44);}
  }
 }
});

test('all 20 locale drafts retain the exact full homepage mission and metadata',async({page})=>{
 await page.goto('/');await page.locator('.header-options summary').click();
 for(const [lang,strings] of Object.entries(core)){
  await page.selectOption('#languageSelect',lang);
  const first=await page.locator('[data-copy="5"]').innerText();
  const detail=await page.locator('[data-copy-detail="5"]').innerText();
  expect(first.trim(),lang).not.toBe('');expect(detail.trim(),lang).not.toBe('');
  expect(normalize(first+detail),lang).toBe(normalize(strings[5]));
  await expect(page.locator('meta[name=description]')).toHaveAttribute('content',strings[5]);
  await expect(page.locator('[data-copy="5"]')).toHaveAttribute('lang',lang);
  await expect(page.locator('[data-copy-detail="5"]')).toHaveAttribute('lang',lang);
 }
});

test('first visit keyboard path reaches the practical steps and local finder without sending',async({page})=>{
 const posts=[];page.on('request',request=>{if(request.method()==='POST') posts.push(request.url())});
 await page.goto('/');await page.locator('.lead .button').focus();await page.keyboard.press('Enter');
 await expect(page).toHaveURL(/\/start-here$/);await expect(page.locator('.lead .button')).toHaveAttribute('href','#help-heading');
 await page.locator('.lead .button').focus();await page.keyboard.press('Enter');
 await expect(page).toHaveURL(/#help-heading$/);await expect(page.locator('#help-heading')).toBeFocused();
 await page.keyboard.press('Tab');const office=page.getByRole('link',{name:'Find an appropriate office'});await expect(office).toBeFocused();
 await page.keyboard.press('Enter');await expect(page).toHaveURL(/\/find-representatives$/);await expect(page.locator('#composer')).toBeVisible();
 expect(posts).toEqual([]);
});

test('without JavaScript first mission, consent and action remain readable',async({browser})=>{
 const ctx=await browser.newContext({javaScriptEnabled:false,viewport:{width:375,height:667}});try{const p=await ctx.newPage();await p.goto('http://127.0.0.1:4173/');await expect(p.locator('[data-copy="5"]')).toHaveText('AI is advancing in a world of unequal power.');await expect(p.locator('[data-copy-detail="5"]')).toContainText('those who control wealth and decisions');await expect(p.locator('[data-copy-detail="5"]')).toContainText('our jobs');await expect(p.locator('.lead small')).toContainText('No signup');await p.locator('.lead .button').click();await expect(p).toHaveURL(/\/start-here$/);await p.locator('.lead .button').click();await expect(p).toHaveURL(/#help-heading$/);await expect(p.getByRole('link',{name:'Find an appropriate office'})).toBeVisible();}finally{await ctx.close();}
});

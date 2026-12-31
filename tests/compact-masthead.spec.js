const {test,expect}=require('@playwright/test');
const AxeBuilder=require('@axe-core/playwright').default;
const pages=require('../tools/public-files.json').filter(name=>name.endsWith('.html')).map(name=>name==='index.html'?'/':name==='404.html'?'/404.html':'/'+name.slice(0,-5));
test('all 29 pages have a two-row compact masthead at 320, 375 and 430px',async({page})=>{
 test.setTimeout(90000);
 for(const route of pages){
  await page.goto(route);
  await page.evaluate(()=>document.fonts.ready);
  for(const width of [320,375,430]){
   await page.setViewportSize({width,height:667});
   const bounds=await page.locator('.site-header').evaluate(el=>{
    const rect=s=>el.querySelector(s).getBoundingClientRect().toJSON();
    return {header:el.getBoundingClientRect().toJSON(),brand:rect('.brand'),share:rect('.share-button'),menu:rect('.header-options summary'),nav:rect('.site-nav'),tabs:[...el.querySelectorAll('.site-nav a')].map(x=>x.getBoundingClientRect().toJSON())};
   });
   expect(bounds.header.height,route+' '+width).toBeLessThanOrEqual(112);
   expect(Math.abs(bounds.share.y-bounds.menu.y)).toBeLessThan(2);
   expect(bounds.brand.y).toBeLessThan(bounds.nav.y);
   expect(bounds.menu.bottom).toBeLessThanOrEqual(bounds.nav.y+1);
   for(const r of [bounds.share,bounds.menu,...bounds.tabs]){
    expect(r.width).toBeGreaterThanOrEqual(44);expect(r.height).toBeGreaterThanOrEqual(44);
    expect(r.x).toBeGreaterThanOrEqual(0);expect(r.right).toBeLessThanOrEqual(width+1);
   }
   await expect(page.getByRole('button',{name:'Share',exact:true})).toBeVisible();
   await expect(page.locator('.header-options summary')).toHaveAccessibleName('Menu');
  }
 }
});
test('mobile hero action is visible early, menu works by keyboard and closes without losing focus',async({page})=>{
 await page.setViewportSize({width:320,height:667});
 await page.goto('/');
 await page.evaluate(()=>document.fonts.ready);
 const hero=await page.locator('#local-action-title').boundingBox();
 expect(hero.y+hero.height).toBeLessThanOrEqual(667);expect(hero.y+hero.height).toBeGreaterThanOrEqual(630);expect(hero.x+hero.width).toBeGreaterThanOrEqual(290);
 const summary=page.locator('.header-options summary');
 await summary.focus();await page.keyboard.press('Enter');
 await expect(page.locator('.header-options')).toHaveAttribute('open','');
 await expect(summary.locator('.menu-close-icon')).toBeVisible();
 await expect(summary.locator('.menu-open-icon')).toBeHidden();
 const trans=page.locator('.header-menu-links a');
 await expect(trans).toHaveAttribute('href','/transparency');
 await page.keyboard.press('Tab');await expect(trans).toBeFocused();
 await page.keyboard.press('Escape');await expect(summary).toBeFocused();
 await expect(page.locator('.header-options')).not.toHaveAttribute('open','');
 await expect(summary.locator('.menu-open-icon')).toBeVisible();
 await page.keyboard.press('Tab');await expect(page.locator('.site-nav a').first()).toBeFocused();
});
test('expanded menu retains readable settings and support links in large-text and RTL',async({page})=>{
 await page.setViewportSize({width:320,height:568});
 await page.goto('/');
 const details=page.locator('.header-options');
 await details.locator('summary').click();
 await page.locator('[data-toggle="large-text"]').click();
 await page.selectOption('#languageSelect','ar');
 await expect(page.locator('html')).toHaveAttribute('dir','rtl');
 await expect(details.locator('summary')).toHaveAccessibleName('القائمة');
 await expect(page.locator('.share-button')).toHaveAccessibleName('مشاركة');
 await expect(page.locator('.header-menu-links a')).toBeVisible();
 await expect(page.locator('.header-policies a').last()).toHaveAttribute('href','/accessibility');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
 expect(results.violations.filter(v=>['serious','critical'].includes(v.impact))).toEqual([]);
 await page.keyboard.press('Escape');await expect(details).not.toHaveAttribute('open','');
});
test('no-script menu remains functional and share is honestly disabled',async({browser})=>{
 const ctx=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:568}});
 try{
  const p=await ctx.newPage();await p.goto('http://127.0.0.1:4173/');
  await expect(p.getByRole('button',{name:'Share',exact:true})).toBeDisabled();
  await p.locator('.header-options summary').click();
  await expect(p.locator('#languageSelect')).toBeDisabled();
  await expect(p.locator('#accessibility-enhancement-fallback')).toBeVisible();
  await p.locator('.header-menu-links a').click();
  await expect(p).toHaveURL(/\/transparency$/);
 }finally{await ctx.close()}
});

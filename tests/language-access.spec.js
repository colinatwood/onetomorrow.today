const {test,expect}=require('@playwright/test');

test('supporting pages expose draft coverage and mark mixed-language controls correctly', async({page})=>{
 await page.setViewportSize({width:320,height:667});
 await page.goto('/');
 await page.locator('.header-options summary').click();
 await page.selectOption('#languageSelect','ar');
 await expect(page.locator('html')).toHaveAttribute('dir','rtl');
 await expect(page.locator('[data-i18n="nav_today"]')).toHaveAttribute('dir','rtl');
 // The fixed English detailed text should remain LTR even in an RTL page.
 await expect(page.locator('#why-more').locator('..')).toHaveAttribute('lang','en');
 await expect(page.locator('#why-more').locator('..')).toHaveAttribute('dir','ltr');
 for(const route of ['/today','/find-representatives','/privacy','/accessibility']){
  await page.goto(route);
  await expect(page.locator('html')).toHaveAttribute('lang','en');
  await expect(page.locator('#partial-language-notice')).toBeVisible();
  await expect(page.locator('#partial-language-notice')).toHaveAttribute('lang','ar');
  await expect(page.locator('#partial-language-notice')).toHaveAttribute('dir','rtl');
  await expect(page.locator('[data-i18n="nav_today"]')).toHaveAttribute('lang','ar');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 }
 await page.locator('.header-options summary').click();
 await page.selectOption('#languageSelect','id');
 const fallback=page.locator('[data-i18n="nav_today"]');
 await expect(fallback).toHaveAttribute('lang','en');
 await expect(fallback).toHaveAttribute('dir','ltr');
 await page.selectOption('#languageSelect','en');
 await expect(page.locator('#partial-language-notice')).toBeHidden();
 await page.reload();
 await expect(page.locator('html')).toHaveAttribute('lang','en');
 await expect(page.locator('#partial-language-notice')).toHaveCount(0);
});

test('share feedback uses current locale when storage unavailable and does not restore stale language',async({page,context})=>{
 await context.addInitScript(()=>{
  Storage.prototype.getItem=function(){throw Error('storage blocked')};
  Storage.prototype.setItem=function(){throw Error('storage blocked')};
  Object.defineProperty(navigator,'share',{value:undefined,configurable:true});
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{}},configurable:true});
 });
 await page.goto('/privacy');
 await page.locator('.header-options summary').click();
 await page.selectOption('#languageSelect','fr');
 const share=page.locator('[data-share-page]');
 const live=page.locator('.share-status');
 await share.click();
 await expect(share).toHaveText('Copié');
 await expect(live).toHaveAttribute('lang','fr');
 await expect(live).toHaveAttribute('dir','ltr');
 await page.selectOption('#languageSelect','ar');
 await expect(share).toHaveText('مشاركة');
 await expect(live).toHaveText('');
 await page.waitForTimeout(1900);
 await expect(share).toHaveText('مشاركة');
 await expect(share).toHaveAttribute('dir','rtl');
 await share.click();
 await expect(live).toHaveText('تم النسخ');
 await expect(live).toHaveAttribute('lang','ar');
 await expect(live).toHaveAttribute('dir','rtl');
});

test('accessibility statement recognizes automated coverage without claiming conformance',async({browser})=>{
 const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});
 try{
  const page=await context.newPage();
  await page.goto('/accessibility');
  await expect(page.locator('main')).toContainText('browser-based axe');
  await expect(page.locator('main')).toContainText('screen-reader and zoom testing');
  await expect(page.locator('main')).toContainText('Automated checks cannot establish WCAG conformance.');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 }finally{await context.close();}
});

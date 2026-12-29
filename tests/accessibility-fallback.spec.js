const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
const pages=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../tools/public-files.json'),'utf8')).filter(x=>x.endsWith('.html')).map(x=>x==='index.html'?'/':'/'+x.slice(0,-5));

test('all public HTML pages disclose unavailable language and display controls without JavaScript',async({browser})=>{
 const ctx=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});
 const p=await ctx.newPage();
 try{
  for(const route of pages){
   await p.goto('http://127.0.0.1:4173'+(route==='/404'?'/404.html':route));
   await p.locator('.header-options summary').focus();
   await p.keyboard.press('Enter');
   await expect(p.locator('#accessibility-enhancement-fallback'),route).toBeVisible();
   await expect(p.locator('#languageSelect'),route).toBeDisabled();
   for(const btn of await p.locator('.header-toggles [data-toggle]').all())await expect(btn,route).toBeDisabled();
   await expect(p.locator('.header-policies a').first(),route).toBeVisible();
   expect(await p.evaluate(()=>document.documentElement.scrollWidth),route).toBeLessThanOrEqual(320);
  }
 }finally{await ctx.close();}
});

test('blocked enhancement script preserves notice instead of implying unavailable controls work',async({page})=>{
 await page.route('**/script.js?*',r=>r.abort());
 await page.goto('/find-representatives');
 await page.locator('.header-options summary').click();
 await expect(page.locator('#accessibility-enhancement-fallback')).toBeVisible();
 await expect(page.locator('#languageSelect')).toBeDisabled();
 for(const btn of await page.locator('.header-toggles button').all())await expect(btn).toBeDisabled();
 await expect(page.getByRole('link',{name:/Privacy/,exact:true}).first()).toBeVisible();
});

test('working script enables language and display controls and hides static fallback',async({page})=>{
 await page.goto('/');
 await page.locator('.header-options summary').click();
 await expect(page.locator('#accessibility-enhancement-fallback')).toBeHidden();
 await expect(page.locator('#languageSelect')).toBeEnabled();
 for(const btn of await page.locator('.header-toggles button').all())await expect(btn).toBeEnabled();
 await page.selectOption('#languageSelect','ar');
 await expect(page.locator('html')).toHaveAttribute('dir','rtl');
 const toggle=page.locator('[data-toggle="high-contrast"]');
 await toggle.focus();await page.keyboard.press('Enter');
 await expect(toggle).toHaveAttribute('aria-pressed','true');
 await page.reload();await page.locator('.header-options summary').click();
 await expect(page.locator('#accessibility-enhancement-fallback')).toBeHidden();
 await expect(page.locator('[data-toggle="high-contrast"]')).toHaveAttribute('aria-pressed','true');
});

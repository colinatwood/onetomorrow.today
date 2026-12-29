const {test,expect}=require('@playwright/test');
const inventory=require('../tools/public-files.json');
const pages=inventory.filter(name=>name.endsWith('.html')).map(name=>name==='index.html'?'/':name==='404.html'?'/404.html':'/'+name.replace(/\.html$/,''));
for(const route of pages){
 test(`${route} fits phone and desktop widths without document overflow`,async({page})=>{
  const res=await page.goto(route);expect(res.status()).toBe(200);
  for(const width of [320,375,430,1024]){
   await page.setViewportSize({width,height:844});
   const actual=await page.evaluate(()=>document.documentElement.scrollWidth);
   expect(actual,`${route} at ${width}px`).toBeLessThanOrEqual(width);
  }
  const disclosure=page.locator('.header-options summary');
  if(await disclosure.count()===1){
   await disclosure.click();const toggle=page.locator('[data-toggle="large-text"]');
   await toggle.click();await expect(toggle).toHaveAttribute('aria-pressed','true');
   for(const width of [320,430]){
    await page.setViewportSize({width,height:844});
    const actual=await page.evaluate(()=>document.documentElement.scrollWidth);
    expect(actual,`${route} large text at ${width}px`).toBeLessThanOrEqual(width);
   }
  }
 });
}

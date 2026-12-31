const {test,expect}=require('@playwright/test');
test('the index explains four dated issues, preserves source limits and has one contact action',async({browser})=>{
 const ctx=await browser.newContext({javaScriptEnabled:false,viewport:{width:375,height:812}});
 const page=await ctx.newPage(),requests=[];
 await ctx.route('**/*',route=>{const r=route.request();requests.push({url:r.url(),method:r.method(),body:r.postData()});return new URL(r.url()).hostname==='127.0.0.1'?route.continue():route.abort()});
 try{
  await page.goto('http://127.0.0.1:4173/');
  const cards=page.locator('.urgency-card');
  await expect(cards).toHaveCount(4);
  await expect(page.locator('#current-situation')).toBeVisible();
  expect((await cards.first().boundingBox()).y).toBeLessThan(680);
  for(const [selector,terms] of [
   ['.climate-card',['2.8°C','1.5°C','Current-policy projection','Projection, not present-day temperature']],
   ['.wealth-card',['75%','2%','2025','not income or a direct power index']],
   ['.ai-card',['1 in 4','Exposure is not job loss','Policy is not starting from zero']],
   ['.peace-card',['$2.89T','≈245,000','2025','not direct war cost alone','not all indirect deaths']]
  ])for(const term of terms)await expect(page.locator(selector)).toContainText(term);
  const sourceLinks=cards.locator('a[href^="https://"]');
  await expect(sourceLinks).toHaveCount(6);
  for(const link of await sourceLinks.all())await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
  await expect(page.locator('a[href="/find-representatives"]')).toHaveCount(1);
  await expect(page.locator('#local-action-title')).toBeInViewport({ratio:1});
  await expect(page.locator('#note,#copyNote,.invitation,.mission-next')).toHaveCount(0);
  await expect(page.locator('a[href="/start-here#invite"]')).toBeVisible();
  expect(requests.every(r=>new URL(r.url).hostname==='127.0.0.1'&&r.method==='GET'&&r.body===null)).toBe(true);
  for(const width of [320,375,1280]){
   await page.setViewportSize({width,height:812});
   await page.evaluate(()=>document.documentElement.style.fontSize='200%');
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
   for(const card of await cards.all())expect(await card.evaluate(n=>n.scrollWidth<=n.clientWidth)).toBe(true);
  }
 }finally{await ctx.close()}
});

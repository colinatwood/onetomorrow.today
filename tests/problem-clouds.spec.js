const {test,expect}=require('@playwright/test');
const timeframes=[['today','Concentrated wealth & power','War & violence','AI governance gaps'],['tomorrow','Loss of autonomy & identity','Forced enhancement','Artificial agency'],['future','Survival without rescue','Life support','Repair capacity']];
for(const [slug,central,one,two] of timeframes){
 test(slug+' problem cloud is responsive, accessible and downloadable without scripts',async({browser})=>{
  const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});
  const page=await context.newPage();try{
   await page.goto('http://127.0.0.1:4173/'+slug);
   const cloud=page.locator('.problem-cloud');await expect(cloud).toBeVisible();
   await expect(cloud.getByRole('img')).toBeVisible();
   await expect.poll(()=>cloud.getByRole('img').evaluate(img=>img.complete && img.naturalWidth>0)).toBeTruthy();
   await expect(cloud.getByRole('img')).toHaveAttribute('alt',new RegExp(central.replace('&','&')));
   await cloud.getByText('Read the issues as text',{exact:true}).click();
   await expect(cloud.locator('.cloud-center strong')).toHaveText(central);
   await expect(cloud.locator('.cloud-node')).toHaveCount(8);
   await expect(cloud.getByText(one,{exact:true})).toBeVisible();await expect(cloud.getByText(two,{exact:true})).toBeVisible();
   await expect(cloud).toContainText('not measured rankings');
   await expect(cloud.getByRole('link',{name:'Download graphic (SVG)'})).toHaveAttribute('href','/assets/'+slug+'-problem-cloud.svg');
   const response=await context.request.get('http://127.0.0.1:4173/assets/'+slug+'-problem-cloud.svg');expect(response.ok()).toBeTruthy();expect(response.headers()['content-type']).toContain('image/svg+xml');expect(await response.text()).toContain('<title id="title">');
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
   await page.evaluate(()=>document.documentElement.style.fontSize='200%');
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
   const nodes=await cloud.locator('.cloud-node').evaluateAll(elements=>elements.map(el=>el.scrollWidth<=el.clientWidth));expect(nodes.every(Boolean)).toBeTruthy();
  }finally{await context.close()}
 });
}

for(const [slug] of timeframes){
 test(slug+' thought cloud reaches the opening mobile and desktop view',async({browser})=>{
  const ctx=await browser.newContext({javaScriptEnabled:false,viewport:{width:375,height:812}});
  const page=await ctx.newPage();
  try{
   await page.goto('http://127.0.0.1:4173/'+slug);
   const intro=page.locator('.horizon-hero'),art=intro.locator('.cloud-art'),action=intro.locator('.actions a').first();
   await expect(intro).toHaveCount(1);
   expect((await art.boundingBox()).y).toBeLessThan(520);
   expect((await action.boundingBox()).y).toBeLessThan((await art.boundingBox()).y);
   expect((await intro.locator('.horizon-copy').boundingBox()).y).toBeGreaterThan((await art.boundingBox()).y);
   await expect(action).toHaveAttribute('href',slug==='today'?'/find-representatives':slug==='tomorrow'?'#principles':'#architecture');
   await page.setViewportSize({width:1280,height:850});
   const picture=await art.boundingBox(),heading=await intro.locator('h1').boundingBox();
   expect(picture.y).toBeLessThan(250);
   expect(picture.x).toBeGreaterThan(heading.x+heading.width-1);
   expect(picture.y).toBeLessThan(heading.y+heading.height);
   await page.setViewportSize({width:320,height:667});
   await page.evaluate(()=>document.documentElement.style.fontSize='200%');
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
   await page.locator('.page-sections summary').click();
   await page.locator('.page-sections a[href="#problemCloudTitle"]').click();
   await expect(page.locator('#problemCloudTitle')).toBeFocused();
  }finally{await ctx.close()}
 });
}

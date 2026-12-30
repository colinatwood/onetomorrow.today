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

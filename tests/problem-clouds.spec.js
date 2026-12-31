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
   const intro=page.locator('.horizon-hero'),art=intro.locator('.cloud-art'),action=intro.locator('.contact-float');
   await expect(intro).toHaveCount(1);
   expect((await art.boundingBox()).y).toBeLessThan(375);
   await expect(intro.locator('.actions')).toHaveCount(0);
   await expect(action).toBeInViewport({ratio:1});
   expect(await action.evaluate(e=>getComputedStyle(e).position)).toBe('fixed');
   await expect(page.locator('a[href="/find-representatives"]')).toHaveCount(1);
   expect((await intro.locator('.horizon-copy').boundingBox()).y).toBeGreaterThan((await art.boundingBox()).y);
   await expect(action).toHaveAttribute('href','/find-representatives');
   const resource=page.locator('.source-panel');
   const plan=page.locator('.charter-panel').first();
   await expect(resource).toContainText('02 · Resources and evidence');
   await expect(plan).toContainText('03 · Implementation plan');
   const shortLinks=resource.locator('.horizon-resource-links a'),evidence=resource.locator('.horizon-evidence');
   expect(await shortLinks.count()).toBeGreaterThanOrEqual(2);
   await expect(evidence).not.toHaveAttribute('open','');
   await expect(shortLinks.first()).toBeVisible();
   await evidence.locator('summary').focus();await page.keyboard.press('Enter');
   await expect(evidence).toHaveAttribute('open','');
   const shortUrls=await shortLinks.evaluateAll(links=>links.map(a=>a.getAttribute('href')));
   expect(await evidence.locator('.source-list a').evaluateAll(links=>links.map(a=>a.getAttribute('href')))).toEqual(shortUrls);
   await evidence.locator('summary').click();
   expect(await resource.evaluate(e=>Boolean(e.compareDocumentPosition(document.querySelector('.charter-panel')) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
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
   await page.setViewportSize({width:667,height:360});
   await page.evaluate(()=>document.documentElement.style.fontSize='100%');
   expect(await action.evaluate(e=>getComputedStyle(e).position)).toBe('static');
  }finally{await ctx.close()}
 });
}

test('single floating horizon contact preserves keyboard access and native private handoff',async({browser})=>{
 const ctx=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667},reducedMotion:'reduce'});
 const page=await ctx.newPage(),requests=[];
 await ctx.route('**/*',route=>{const r=route.request();requests.push({url:r.url(),method:r.method(),body:r.postData()});return new URL(r.url()).hostname==='127.0.0.1'?route.continue():route.abort()});
 try{
  for(const [slug] of timeframes){
   await page.goto('http://127.0.0.1:4173/'+slug);
   const contact=page.getByRole('link',{name:'Contact your representative',exact:true});
   await expect(contact).toHaveCount(1);await expect(contact).toBeInViewport({ratio:1});
   const box=await contact.boundingBox();expect(box.x+box.width).toBeGreaterThan(290);expect(box.y+box.height).toBeGreaterThan(630);
   await page.evaluate(()=>document.documentElement.style.fontSize='200%');
   await expect(contact).toBeInViewport({ratio:1});
   const last=page.locator('main a').last(),previous=page.locator('main a').nth(-2);
   await previous.scrollIntoViewIfNeeded();await previous.focus();await page.keyboard.press('Tab');await expect(last).toBeFocused();
   await expect.poll(()=>last.evaluate(n=>{const r=n.getBoundingClientRect(),hit=document.elementFromPoint(r.left+Math.min(r.width/2,10),r.top+r.height/2);return hit===n||n.contains(hit)})).toBe(true);
   await contact.focus();await page.keyboard.press('Enter');await expect(page).toHaveURL(/find-representatives$/);
   await expect(page.locator('#quickMailto')).toHaveAttribute('href',/^mailto:\?/);
  }
  expect(requests.every(r=>new URL(r.url).hostname==='127.0.0.1'&&r.method==='GET'&&r.body===null)).toBe(true);
 }finally{await ctx.close()}
});

const {test,expect}=require('@playwright/test');
test('homepage and finder link to a clear response-based plan without sending or collecting',async({browser})=>{
 const ctx=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667},acceptDownloads:true});
 const requests=[];await ctx.route('**/*',route=>{const r=route.request();requests.push({url:r.url(),method:r.method(),body:r.postData()});if(new URL(r.url()).hostname!=='127.0.0.1')return route.abort();return route.continue()});
 const p=await ctx.newPage();try{
  await p.goto('http://127.0.0.1:4173/');
  await expect(p.getByRole('link',{name:'Choose your next step and follow up'})).toHaveAttribute('href','/local-government#afterContact');
  await p.getByRole('link',{name:'Choose your next step and follow up'}).click();
  await expect(p).toHaveURL(/local-government#afterContact$/);
  const panel=p.locator('.followup-panel');await expect(panel.getByRole('heading',{name:'After you send your email'})).toBeVisible();
  await expect(panel).toContainText('suggested interval, not an official deadline');await expect(panel).toContainText('7–14 days');
  await expect(panel.locator('.outcome-card')).toHaveCount(4);
  for(const name of ['No reply yet','Referred elsewhere or unable to act','Discussion or meeting offered','Action proposed or approved'])await expect(panel.getByText(name,{exact:true})).toBeVisible();
  await panel.getByText('No reply yet',{exact:true}).click();
  await expect(panel).toContainText('No reply alone is not evidence of disagreement');
  const link=panel.getByRole('link',{name:'Open follow-up email'});await expect(link).toBeVisible();
  const u=new URL(await link.getAttribute('href'));expect(u.protocol).toBe('mailto:');expect(u.pathname).toBe('');expect([...u.searchParams.keys()]).toEqual(['subject','body']);
  await panel.getByText('Read or copy the follow-up draft',{exact:true}).click();
  const paras=await panel.locator('.followup-draft p').allTextContents();expect(u.searchParams.get('subject')).toBe(paras[0].replace(/^Subject:\s*/,''));expect(u.searchParams.get('body')).toBe(paras.slice(1).join('\n\n'));
  await expect(panel.getByRole('heading',{name:'Make the next step measurable'})).toBeVisible();
  await expect(panel).toContainText('Example, not an existing pilot');
  await expect(panel.locator('form,input,textarea')).toHaveCount(0);
  const downloadPromise=p.waitForEvent('download');await panel.getByRole('link',{name:'Download the private next-step worksheet (text)'}).click();const dl=await downloadPromise;expect(dl.suggestedFilename()).toBe('local-action-next-step-v1.txt');expect(await dl.failure()).toBeNull();await dl.delete();
  expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await p.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await p.goto('http://127.0.0.1:4173/find-representatives');await expect(p.getByRole('link',{name:'After sending: next steps'})).toHaveAttribute('href','/local-government#afterContact');
  expect(requests.every(r=>new URL(r.url).hostname==='127.0.0.1'&&r.method==='GET'&&r.body===null)).toBe(true);
 }finally{await ctx.close()}
});

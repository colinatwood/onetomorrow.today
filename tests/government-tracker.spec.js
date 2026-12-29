const {test,expect}=require('@playwright/test');
test('Government tracker distinguishes statutory and rule dates and discloses incomplete source access without JS',async({browser})=>{
  const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});
  const page=await context.newPage();
  const external=[];
  await context.route('**/*',route=>{
    if(new URL(route.request().url()).hostname!=='127.0.0.1'){
      external.push(route.request().url()); return route.abort();
    }
    return route.continue();
  });
  await page.goto('/government-tracker');
  const colorado=page.locator('section[aria-labelledby="us-co-admt-2026"]');
  await expect(colorado).toContainText('January 1, 2027');
  await expect(colorado).toContainText('January 14, 2027');
  await expect(colorado.getByRole('link',{name:'Colorado Secretary of State rule docket, 2026-00360'})).toHaveAttribute('referrerpolicy','no-referrer');
  await expect(page.locator('section[aria-labelledby="nl-amsterdam-register-2020"]')).toContainText('historical evidence');
  await expect(page.locator('section[aria-labelledby="br-vitoria-ai-working-group-2024"]')).toContainText('plan was presented');
  for(const id of ['un-general-assembly-78-265','ca-ontario-ai-directive-2024','in-tamil-nadu-ai-policy-2020']){
    await expect(page.locator('section[aria-labelledby="'+id+'"]')).toContainText('Earlier review date retained');
  }
  await expect(page.getByRole('link',{name:'View current source data'})).toHaveAttribute('href','/assets/government-actions-v2.json');
  await expect(page.locator('body')).toContainText('No responses to OneTomorrow outreach are recorded');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(external).toEqual([]);
  await context.close();
});

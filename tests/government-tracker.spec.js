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
  const un=page.locator('section[aria-labelledby="un-general-assembly-78-265"]');
  await expect(un).toContainText('Reviewed 2026-12-29');
  await expect(un).toContainText('official Assembly action date (2024)');
  await expect(un.getByRole('link',{name:'UN Mandate Registry resolution text'})).toHaveAttribute('referrerpolicy','no-referrer');
  const tamil=page.locator('section[aria-labelledby="in-tamil-nadu-ai-policy-2020"]');
  await expect(tamil).toContainText('Reviewed 2026-12-29');
  await expect(tamil).toContainText('No current implementation verified');
  await expect(tamil.getByRole('link',{name:'Source: Tamil Nadu treasury portal full 2020 policy PDF'})).toHaveAttribute('referrerpolicy','no-referrer');
  const ontario=page.locator('section[aria-labelledby="ca-ontario-ai-directive-2024"]');
  await expect(ontario).toContainText('Earlier review date retained');
  await expect(ontario).toContainText('Reviewed 2026-12-22');
  await expect(ontario).toContainText('three self-reported internal tools');
  await expect(ontario).toContainText('not comprehensive coverage');
  await expect(ontario).toContainText('actual rollout and results are not verified');
  await expect(ontario.getByRole('link',{name:'Ontario Public Service AI use-case inventory'})).toHaveAttribute('href','https://data.ontario.ca/dataset/artificial-intelligence-ai-use-cases-in-the-ontario-public-service');
  await expect(ontario.getByRole('link',{name:'English inventory CSV and data dictionary'})).toHaveAttribute('referrerpolicy','no-referrer');
  await expect(page.getByRole('link',{name:'View current source data'})).toHaveAttribute('href','/assets/government-actions-v4.json');
  await expect(page.locator('body')).toContainText('No responses to OneTomorrow outreach are recorded');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(external).toEqual([]);
  await context.close();
});

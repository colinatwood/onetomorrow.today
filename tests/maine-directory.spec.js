const {test,expect}=require('@playwright/test');

test('Maine pilot is usable without JavaScript, an address or an inferred district',async({browser})=>{
  const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});
  const page=await context.newPage();
  const external=[];
  await context.route('**/*',route=>{
    if(new URL(route.request().url()).hostname!=='127.0.0.1'){
      external.push(route.request().url());return route.abort();
    }
    return route.continue();
  });
  await page.goto('/find-representatives');
  await page.locator('#advancedDirectory > summary').click();
  await page.locator('#advancedComposer > summary').click();
  const pilot=page.locator('#maine-pilot');
  await pilot.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(pilot).toHaveAttribute('open','');
  await expect(pilot).toContainText('Portland is one example');
  await expect(pilot).toContainText('Do not assume the first result is yours');
  await expect(pilot).toContainText('directory is unavailable');
  await expect(pilot.getByRole('link',{name:'legislative contact guide'})).toBeVisible();
  await expect(pilot.locator('form,input,iframe')).toHaveCount(0);
  for(const link of await pilot.locator('a').all()){
    await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
    const url=new URL(await link.getAttribute('href'));
    expect(url.protocol).toBe('https:');
    expect(url.search).toBe('');
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(external).toEqual([]);
  await context.close();
});

test('Maine directory unavailable path keeps a separate official fallback and sends no selection',async({page,context})=>{
  const external=[];
  await context.route('**/*',route=>{
    const req=route.request();
    if(new URL(req.url()).hostname!=='127.0.0.1'){
      external.push({url:req.url(),method:req.method(),referer:req.headers().referer,body:req.postData()});
      return route.fulfill({status:503,body:'Synthetic external service unavailable'});
    }
    return route.continue();
  });
  await page.goto('/find-representatives');
  await page.locator('#advancedDirectory > summary').click();
  await page.locator('#advancedComposer > summary').click();
  await page.selectOption('#finderCountry','us');
  await page.selectOption('#finderLevel','state');
  await page.locator('#maine-pilot summary').click();
  await expect(page.locator('#composerRecipient')).toHaveValue('');
  expect(external).toEqual([]);
  const primary=page.locator('#maine-pilot').getByRole('link',{name:'House members by town'});
  await primary.click();
  await expect(page.locator('body')).toContainText('Synthetic external service unavailable');
  expect(external).toEqual([{url:'https://www.legislature.maine.gov/house/MemberProfiles/ListAlphaTown',method:'GET',referer:undefined,body:null}]);
  await page.goBack();
  if(await page.locator('#advancedDirectory').getAttribute('open')===null)await page.locator('#advancedDirectory > summary').click();
  const pilot=page.locator('#maine-pilot');
  if(!(await pilot.getAttribute('open')!==null)) await pilot.locator('summary').click();
  await expect(pilot.getByRole('link',{name:'legislative contact guide'})).toBeVisible();
  await expect(pilot).toContainText('public library');
  await expect(page.locator('#composerRecipient')).toHaveValue('');
});

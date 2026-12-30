const {test,expect}=require('@playwright/test');

test('simple local leader lookup starts with only country, no address capture, and direct private mailto',async({page,context})=>{
 const requests=[];
 await context.route('**/*',async route=>{
  const req=route.request();requests.push({url:req.url(),method:req.method(),body:req.postData(),referrer:req.headers().referer});
  if(new URL(req.url()).hostname!=='127.0.0.1')return route.fulfill({status:200,body:'Synthetic official page'});
  return route.continue();
 });
 await page.setViewportSize({width:375,height:667});
 await page.goto('/find-representatives');
 await expect(page.getByRole('heading',{level:1})).toHaveText('Find your local leader.');
 await expect(page.locator('#advancedDirectory')).not.toHaveAttribute('open','');
 await expect(page.locator('#advancedComposer')).not.toHaveAttribute('open','');
 await expect(page.locator('.quick-lookup input,.quick-lookup textarea,.quick-lookup form')).toHaveCount(0);
 await expect(page.locator('#quickLocalRoutes li:visible')).toHaveCount(0);
 await expect(page.locator('#quickLookupFallback')).toBeHidden();
 const country=page.locator('#finderCountry');await expect(country).toBeEnabled();
 const baselineStorage=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
 await country.selectOption('gb');
 const official=page.locator('#quickLocalRoutes li:visible a');await expect(official).toHaveCount(1);
 await expect(official).toHaveAttribute('href','https://www.gov.uk/find-your-local-councillors');
 await expect(official).toHaveAttribute('referrerpolicy','no-referrer');
 await expect(page.locator('#quickLookupStatus')).toContainText('starting point');
 const raw=await page.locator('#quickMailto').getAttribute('href');const mail=new URL(raw);
 expect(mail.protocol).toBe('mailto:');expect(mail.pathname).toBe('');expect([...mail.searchParams.keys()]).toEqual(['subject','body']);
 await country.selectOption('au');await expect(page.locator('#quickLocalRoutes li:visible')).toHaveCount(3);
 await expect(page.locator('#quickLocalRoutes li:visible').first()).toContainText('NSW');
 await country.selectOption('other');await expect(page.locator('#quickLookupFallback')).toBeVisible();
 await expect(page.locator('#quickLocalRoutes li:visible')).toHaveCount(0);
 await expect(page.locator('.quick-missing')).toContainText('User identified · not verified');
 await expect(page.getByRole('link',{name:'Suggest a missing contact'})).toHaveAttribute('href','https://github.com/colinatwood/onetomorrow.today/issues/new?template=directory-suggestion.yml');
 await expect(page.getByRole('link',{name:'Suggest a missing contact'})).toHaveAttribute('referrerpolicy','no-referrer');
 await country.selectOption('gb');
 expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(baselineStorage);
 expect(requests.every(r=>new URL(r.url).hostname==='127.0.0.1'&&r.method==='GET'&&r.body===null)).toBe(true);
 await official.click();
 await expect(page.locator('body')).toContainText('Synthetic official page');
 expect(requests.filter(r=>new URL(r.url).hostname!=='127.0.0.1')).toEqual([{url:'https://www.gov.uk/find-your-local-councillors',method:'GET',body:null,referrer:undefined}]);
});

test('no-script lookup and email remain available; advanced records accessible without account',async({browser})=>{
 const c=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});const p=await c.newPage();
 try{
  await p.goto('http://127.0.0.1:4173/find-representatives');
  await expect(p.locator('#finderCountry')).toBeDisabled();await expect(p.locator('#quickLocalRoutes li:visible')).toHaveCount(11);
  await expect(p.locator('#quickMailto')).toBeVisible();await expect(p.getByRole('link',{name:'Suggest a missing contact'})).toBeVisible();
  await p.locator('#advancedDirectory > summary').click();await expect(p.locator('#directoryList a').first()).toBeVisible();
  await p.locator('#advancedComposer > summary').click();await expect(p.getByRole('link',{name:'Download the local template'})).toBeVisible();
  expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 }finally{await c.close()}
});

test('simple controls fit narrow larger text and only advanced deep link opens editor',async({page})=>{
 await page.setViewportSize({width:320,height:667});await page.goto('/find-representatives');
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');
 await page.selectOption('#finderCountry','fr');await expect(page.locator('#quickLocalRoutes li:visible')).toHaveCount(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 await page.goto('/find-representatives#composeTitle');await expect(page.locator('#advancedComposer')).toHaveAttribute('open','');
 await expect(page.locator('#composer')).toBeVisible();
});

const addedRoutes=[
 ['ie','Ireland · Find your local authority','Ireland — Find your local authority','https://www.localgov.ie/find-my-local-authority'],
 ['nl','Netherlands · Municipal directory','Netherlands — Municipal directory','https://organisaties.overheid.nl/Gemeenten/'],
 ['za','South Africa · Find a municipality','South Africa — Provincial and local government directory','https://www.gov.za/about-government/contact-directory/provincial-local-government'],
 ['au','Australia (Queensland) · Council lookup','Australia, Queensland — Local government directory','https://www.dlgwv.qld.gov.au/local-government/for-the-community/local-government-directory/search-the-local-government-directory']
];

test('expanded local directory routes use private static handoffs with clear jurisdiction and consistent advanced results',async({page,context})=>{
 const requests=[];
 await context.route('**/*',route=>{
  const req=route.request();
  if(new URL(req.url()).hostname!=='127.0.0.1'){
   requests.push({url:req.url(),method:req.method(),body:req.postData(),referrer:req.headers().referer});
   return route.fulfill({status:200,body:'Synthetic official directory'});
  }
  return route.continue();
 });
 for(const [code,quick,advanced,url] of addedRoutes){
  await page.goto('/find-representatives');
  const storage=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
  await page.setViewportSize({width:320,height:667});
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  await page.selectOption('#finderCountry',code);
  const link=page.locator('#quickLocalRoutes').getByRole('link',{name:quick,exact:true});
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href',url);
  await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
  await expect(page.locator('#quickLocalRoutes li:visible')).toHaveCount(code==='au'?3:1);
  await expect(page.locator('#quickLookupFallback')).toBeHidden();
  await page.locator('#advancedDirectory > summary').click();
  await page.selectOption('#finderLevel','local');
  const counterpart=page.locator('#directoryList').getByRole('link',{name:advanced,exact:true});
  await expect(counterpart).toBeVisible();
  await expect(counterpart).toHaveAttribute('href',url);
  await expect(counterpart).toHaveAttribute('referrerpolicy','no-referrer');
  await expect(page.locator('#noDirectorySuggestion')).toBeHidden();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(storage);
  expect(requests.length).toBe(addedRoutes.findIndex(r=>r[0]===code));
  await link.click();
  await expect(page.locator('body')).toHaveText('Synthetic official directory');
 }
 expect(requests).toEqual(addedRoutes.map(r=>({url:r[3],method:'GET',body:null,referrer:undefined})));
});

test('every quick local link has a corresponding advanced local result and no-script route',async({browser})=>{
 const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});
 try{
  const page=await context.newPage();
  await page.goto('http://127.0.0.1:4173/find-representatives');
  const quick=await page.locator('#quickLocalRoutes li').evaluateAll(rows=>rows.map(r=>({code:r.dataset.quickCountry,url:r.querySelector('a').href})));
  expect(quick).toHaveLength(11);
  expect(new Set(quick.map(r=>r.code)).size).toBe(9);
  await page.locator('#advancedDirectory > summary').click();
  const advanced=await page.locator('#directoryList li[data-directory]').evaluateAll(rows=>rows.map(r=>({codes:r.dataset.countries.split(' '),levels:r.dataset.levels.split(' '),url:r.querySelector('a').href})));
  for(const r of quick)expect(advanced.some(a=>a.codes.includes(r.code)&&a.levels.includes('local')&&a.url===r.url)).toBe(true);
  for(const [,name,,url] of addedRoutes){
   const link=page.locator('#quickLocalRoutes').getByRole('link',{name,exact:true});
   await expect(link).toBeVisible();
   await expect(link).toHaveAttribute('href',url);
   await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 }finally{await context.close()}
});

const {test,expect}=require('@playwright/test');

test("Today's initial goal distributes democratic authority and retains lawful transition limits",async({page})=>{
 await page.setViewportSize({width:320,height:667});
 await page.goto('/today');
 await expect(page.getByRole('heading',{level:1})).toHaveText('From national to global sovereignty.');
 const panel=page.locator('[aria-labelledby="sovereigntyTitle"]');
 for(const name of ['Global','National','Provincial or regional','Local or municipal'])await expect(panel.getByRole('heading',{name,exact:true})).toBeVisible();
 await expect(panel).toContainText('global popular sovereignty');
 await expect(panel).toContainText('no new authority over nonparticipants is assumed');
 await expect(panel).toContainText('No participating government');
 await expect(panel.getByRole('link',{name:'Articles 108–109'})).toHaveAttribute('referrerpolicy','no-referrer');
 await expect(panel.getByRole('link',{name:'Email local leadership to start'})).toHaveAttribute('href','/#local-action-title');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 await page.goto('/topics');
 await page.getByRole('searchbox').fill('sovereignty');
 await page.getByLabel('Work status').selectOption('proposed');
 const card=page.locator('[data-topic-card]').filter({has:page.getByRole('heading',{name:'Global popular sovereignty and representative democracy',exact:true})});
 await expect(card).toBeVisible();
 await expect(card.locator('.topic-primary-link')).toHaveAttribute('href','/today#sovereigntyTitle');
});

test('front-page email text and optional local draft work without scripts or external requests',async({browser})=>{
 const ctx=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});const page=await ctx.newPage();const external=[];
 await ctx.route('**/*',route=>{
  if(new URL(route.request().url()).hostname!=='127.0.0.1'){external.push(route.request().url());return route.abort();}
  return route.continue();
 });
 try{
  await page.goto('http://127.0.0.1:4173/');
  await page.locator('.lead .button').click();
  await expect(page.locator('#local-action-title')).toHaveText('Email your local leadership.');
  await expect(page.locator('#local-action-title')).toBeFocused();
  const panel=page.locator('[aria-labelledby="local-action-title"]');
  await expect(panel.getByRole('link',{name:'Find the right local office'})).toHaveAttribute('href','/find-representatives');
  const draft=panel.locator('.local-action-draft');const paras=await draft.locator('p').allTextContents();
  const href=await draft.getByRole('link',{name:'Open draft in my email app'}).getAttribute('href');
  const url=new URL(href);
  expect(url.protocol).toBe('mailto:');expect(url.pathname).toBe('');
  expect(url.searchParams.get('subject')).toBe(paras[0].replace(/^Subject:\s*/,''));
  expect(url.searchParams.get('body')).toBe(paras.slice(1,5).join('\n\n'));
  expect([...url.searchParams.keys()]).toEqual(['subject','body']);
  expect(href.length).toBeLessThan(1800);
  expect(external).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 }finally{await ctx.close()}
});

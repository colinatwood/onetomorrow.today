const {test,expect}=require('@playwright/test');

test('homepage offers a compact, English-labelled path to peace, climate and AI readiness',async({page})=>{
  await page.setViewportSize({width:375,height:667});
  await page.goto('/');
  const path=page.getByRole('link',{name:'Why peace, climate action and AI readiness cannot wait'});
  await expect(path).toHaveAttribute('href','/why#whyUrgencyTitle');
  await expect(path.locator('xpath=ancestor::section[1]')).toHaveAttribute('lang','en');
  await path.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/why#whyUrgencyTitle$/);
  await expect(page.locator('#whyUrgencyTitle')).toBeFocused();
  for(const id of ['whyPeace','whyClimate','whyAIReadiness'])await expect(page.locator('#'+id)).toBeVisible();
  await page.getByRole('link',{name:'Start with one decision',exact:true}).click();
  await expect(page).toHaveURL(/\/start-here#first-decision$/);
});

test('new discussion retains sources and practical choices without automatic external requests',async({browser})=>{
 const ctx=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});
 const page=await ctx.newPage();const external=[];
 await ctx.route('**/*',route=>{
  if(new URL(route.request().url()).hostname!=='127.0.0.1'){external.push(route.request().url());return route.abort();}
  return route.continue();
 });
 try{
  await page.goto('http://127.0.0.1:4173/why#whyUrgencyTitle');
  const panel=page.locator('[aria-labelledby="whyUrgencyTitle"]');
  await expect(panel).toContainText('not a measure of waste or war costs alone');
  await expect(panel).toContainText('self-defense');
  await expect(panel).toContainText('Policy is not starting from zero');
  for(const link of await panel.locator('a[href^="https://"]').all()){
   await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
  }
  const hosts=await panel.locator('a[href^="https://"]').evaluateAll(links=>links.map(a=>new URL(a.href).hostname));
  expect(hosts).toEqual(['www.sipri.org','www.un.org','www.itu.int','www.ipcc.ch','www.unep.org','www.un.org']);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.goto('http://127.0.0.1:4173/today');
  for(const id of ['whyPeace','whyClimate','whyAIReadiness'])await expect(page.locator('a[href="/why#'+id+'"]')).toBeVisible();
  expect(external).toEqual([]);
 }finally{await ctx.close()}
});

test('peace, energy transition and AI preparedness are searchable proposed topics',async({page})=>{
 await page.goto('/topics');
 for(const [query,title,target] of [
  ['propaganda','Peace and international cooperation','whyPeace'],
  ['petroleum','Fossil fuels and a fair energy transition','whyClimate'],
  ['readiness','Preparing for AGI and responsible AI','whyAIReadiness']]){
  await page.getByRole('searchbox').fill(query);
  await page.getByLabel('Work status').selectOption('proposed');
  const card=page.locator('[data-topic-card]').filter({has:page.getByRole('heading',{name:title,exact:true})});
  await expect(card).toBeVisible();
  await expect(card).toHaveAttribute('data-status','proposed');
  await expect(card.locator('.topic-primary-link')).toHaveAttribute('href','/why#'+target);
  await page.getByRole('button',{name:'Clear',exact:true}).click();
 }
});

test('the wealth and power gap is central, sourced, searchable and connected to accountability',async({page})=>{
 await page.setViewportSize({width:320,height:667});
 await page.goto('/');
 await expect(page.locator('.lead-summary')).toHaveText('AI is advancing in a world of unequal power.');
 await expect(page.locator('.lead-detail')).toContainText('those who control wealth and decisions');
 const link=page.getByRole('link',{name:'Read the case for closing the power gap'});
 await link.click();
 await expect(page).toHaveURL(/\/why#whyPowerGap$/);
 await expect(page.locator('#whyPowerGap')).toBeFocused();
 const panel=page.locator('[aria-labelledby="whyPowerGap"]');
 await expect(panel).toContainText('75% of global personal wealth');
 await expect(panel).toContainText('2%');
 await expect(panel).toContainText("not every person's political influence");
 const urls=await panel.locator('a[href^="https://"]').evaluateAll(links=>links.map(a=>[new URL(a.href).hostname,a.referrerPolicy]));
 expect(urls).toEqual([['wir2026.wid.world','no-referrer'],['unctad.org','no-referrer'],['hdr.undp.org','no-referrer']]);
 await expect(panel.getByRole('link',{name:'See proposed public accountability safeguards'})).toHaveAttribute('href','/today#accountability');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 await page.goto('/topics');
 await page.getByRole('searchbox').fill('inequality');
 await page.getByLabel('Work status').selectOption('proposed');
 const card=page.locator('[data-topic-card]').filter({has:page.getByRole('heading',{name:'Wealth, power and public voice',exact:true})});
 await expect(card).toBeVisible();
 await expect(card.locator('.topic-primary-link')).toHaveAttribute('href','/why#whyPowerGap');
});

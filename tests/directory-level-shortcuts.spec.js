const {test,expect}=require('@playwright/test');
const AxeBuilder=require('@axe-core/playwright').default;

test('a local miss offers only actual other directory levels without changing the selection',async({page})=>{
 const requests=[];page.on('request',r=>requests.push({url:r.url(),method:r.method(),data:r.postData()}));
 await page.setViewportSize({width:320,height:667});
 await page.goto('/find-representatives');
  await page.locator('#advancedDirectory > summary').click();
  await page.locator('#advancedComposer > summary').click();
 const country=page.locator('#finderCountry'),level=page.locator('#finderLevel'),alternatives=page.locator('#finderOtherLevels');
 await expect(alternatives).toBeHidden();
 await country.selectOption('sg');
 await expect(level).toHaveValue('local');
 await expect(page.locator('#finderAdvice')).toContainText('No directory is listed');
 await expect(page.locator('#finderAdvice')).toContainText('Other listed directory levels are available below');
 await page.locator('#composerSubject').fill('Synthetic draft subject');
 await page.locator('#composerMessage').fill('Synthetic draft body');
 const national=page.getByRole('button',{name:'See national directories'});
 await expect(national).toBeVisible();
 await expect(alternatives.getByRole('button')).toHaveCount(1);
 await expect(page.locator('#noDirectorySuggestion')).toBeVisible();
 await expect(page.getByRole('link',{name:'Singapore — Current MPs',exact:true})).toBeHidden();
 expect((await national.boundingBox()).height).toBeGreaterThanOrEqual(44);
 await national.focus();await page.keyboard.press('Enter');
 await expect(level).toHaveValue('national');await expect(level).toBeFocused();
 await expect(alternatives).toBeHidden();
 await expect(page.getByRole('link',{name:'Singapore — Current MPs',exact:true})).toBeVisible();
 await expect(page.locator('#composerRecipient')).toHaveValue('');
 await expect(page.locator('#composerSubject')).toHaveValue('Synthetic draft subject');
 await expect(page.locator('#composerMessage')).toHaveValue('Synthetic draft body');
 await country.selectOption('other');
 await expect(alternatives).toBeHidden();await expect(page.locator('#noDirectorySuggestion')).toBeVisible();
 await level.selectOption('global');await expect(alternatives).toBeHidden();
 expect(requests.every(r=>new URL(r.url).hostname==='127.0.0.1'&&r.method==='GET'&&r.data===null)).toBe(true);
});

test('EU regional and national options remain separate and fit enlarged narrow text',async({page})=>{
 await page.setViewportSize({width:320,height:667});
 await page.goto('/find-representatives');
  await page.locator('#advancedDirectory > summary').click();
  await page.locator('#advancedComposer > summary').click();
 await page.locator('#finderCountry').selectOption('at');
 await page.locator('#finderLevel').selectOption('state');
 const alternatives=page.locator('#finderOtherLevels');
 await expect(alternatives.getByRole('button')).toHaveCount(3);
 await expect(alternatives.getByRole('button',{name:'See local directories'})).toBeVisible();
 const regional=alternatives.getByRole('button',{name:'See regional directories'});
 await expect(regional).toBeVisible();
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 const audit=await new AxeBuilder({page}).include('#finderOtherLevels').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
 expect(audit.violations.filter(v=>['serious','critical'].includes(v.impact))).toEqual([]);
 await regional.click();
 await expect(page.locator('#finderLevel')).toHaveValue('regional');
 await expect(page.getByRole('link',{name:'European Union — Members of the European Parliament',exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Austria — National Council members',exact:true})).toBeHidden();
 await page.locator('#finderCountry').selectOption('es');
 await page.locator('#finderLevel').selectOption('national');
 await expect(alternatives.getByRole('button')).toHaveCount(2);
 await expect(regional).toBeVisible();
 const local=alternatives.getByRole('button',{name:'See local directories'});
 await expect(local).toBeVisible();
 await local.click();
 await expect(page.locator('#finderLevel')).toHaveValue('local');
 await expect(page.locator('#directoryList').getByRole('link',{name:'Spain — Municipal directory',exact:true})).toBeVisible();
 await expect(page.locator('#directoryList').getByRole('link',{name:'European Union — Members of the European Parliament',exact:true})).toBeHidden();
 await expect(page.locator('#composerRecipient')).toHaveValue('');
});

test('no-script directory links remain available without misleading alternate controls',async({browser})=>{
 const ctx=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});
 try{
  const page=await ctx.newPage();await page.goto('http://127.0.0.1:4173/find-representatives');
  await page.locator('#advancedDirectory > summary').click();
  await page.locator('#advancedComposer > summary').click();
  await expect(page.locator('#finderOtherLevels')).toBeHidden();
  await expect(page.getByRole('link',{name:'Japan — House of Representatives members',exact:true})).toBeVisible();
 }finally{await ctx.close()}
});

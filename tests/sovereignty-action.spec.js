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
  await expect(page.locator('#local-action-title')).toHaveText('Email local leadership');
  await expect(page.locator('#local-action-title')).toBeFocused();
  const panel=page.locator('[aria-labelledby="local-action-title"]');
  await expect(panel.getByRole('link',{name:'Find the right local office'})).toHaveAttribute('href','/find-representatives');
  const draft=panel.locator('.local-action-draft');const details=draft.locator('#initialDraftText');await expect(details).not.toHaveAttribute('open','');
  await expect(draft.getByRole('link',{name:'Open draft in my email app'})).toBeVisible();
  await details.locator('summary').focus();await page.keyboard.press('Enter');await expect(details).toHaveAttribute('open','');
  const paras=await details.locator('p').allTextContents();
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

test('front-page action exposes the recipientless draft within the first phone viewport, with or without scripts',async({browser})=>{
 for(const javaScriptEnabled of [true,false])for(const [width,height] of [[320,667],[375,812]]){
  const c=await browser.newContext({javaScriptEnabled,viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const p=await c.newPage(),external=[];
  await c.route('**/*',r=>{const req=r.request();if(new URL(req.url()).hostname!=='127.0.0.1'||req.method()!=='GET'||req.postData()!==null){external.push(req.url());return r.abort()}return r.continue()});
  try{
   await p.goto('http://127.0.0.1:4173/');
   await p.evaluate(()=>document.fonts.ready);
   const title=p.locator('#local-action-title'),office=p.getByRole('link',{name:'Find the right local office'}),mail=p.locator('#initialLocalMailto'),read=p.locator('#initialDraftText');
   await expect(title).toBeInViewport({ratio:1});
   expect(await title.evaluate(n=>Boolean(n.compareDocumentPosition(document.querySelector('.lead')) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
   await expect(office).toBeInViewport({ratio:1});
   await expect(mail).toBeInViewport({ratio:1});
   const followup=p.getByRole('link',{name:'Choose your next step and follow up'});await expect(followup).toBeInViewport({ratio:1});
   await expect(read).not.toHaveAttribute('open','');
   await expect(mail).toHaveAttribute('href',/^mailto:\?subject=/);
   expect((await mail.boundingBox()).height).toBeGreaterThanOrEqual(44);
   expect(external).toEqual([]);
   await p.evaluate(()=>document.documentElement.style.fontSize='200%');
   expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
   await read.locator('summary').focus();await p.keyboard.press('Enter');await expect(read).toHaveAttribute('open','');
   expect((await read.locator('summary').boundingBox()).height).toBeGreaterThanOrEqual(44);
   expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
   expect(external).toEqual([]);
  }finally{await c.close()}
 }
});

test('horizons distinguish why, present asks, preparation and long-term destination',async({browser})=>{
 const c=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667},reducedMotion:'reduce'});
 const p=await c.newPage();const req=[];await c.route('**/*',r=>{const q=r.request();req.push({url:q.url(),method:q.method(),body:q.postData()});return new URL(q.url()).hostname==='127.0.0.1'?r.continue():r.abort()});
 try{
  await p.goto('http://127.0.0.1:4173/');
  await expect(p.locator('#local-action-title')).toHaveText('Email local leadership');
  await expect(p.locator('.action-intro')).toContainText('War, environmental harm and concentrated power');
  const today=p.getByRole('link',{name:'What to ask representatives now'});await expect(today).toHaveAttribute('href','/today#askToday');await today.focus();await p.keyboard.press('Enter');
  await expect(p).toHaveURL(/today#askToday$/);const ask=p.locator('[aria-labelledby="askToday"]');
  await expect(ask.getByRole('heading')).toHaveText('What to ask representatives now');
  for(const text of ['Democratic power:','Peace and the planet:','AI and livelihoods:','Accountability:','If another level has authority','not a claim that a municipality can transfer national sovereignty'])await expect(ask).toContainText(text);
  expect(await ask.evaluate(e=>Boolean(e.compareDocumentPosition(document.querySelector('.problem-cloud')) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await expect(ask.getByRole('link',{name:'Open the private email resource'})).toHaveAttribute('href','/#local-action-title');
  await p.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await p.goto('http://127.0.0.1:4173/tomorrow');await expect(p.locator('.manifesto-hero .eyebrow')).toHaveText('Tomorrow · What we are preparing for');await expect(p.locator('.manifesto-hero')).toContainText('not a prerequisite for action today');
  await p.goto('http://127.0.0.1:4173/future');await expect(p.locator('.manifesto-hero .eyebrow')).toHaveText('Future · Where we want to go');await expect(p.locator('.manifesto-hero')).toContainText('not a promise of flight readiness');
  await expect(p.locator('.manifesto-hero').getByRole('link',{name:'Take action today'})).toHaveAttribute('href','/#local-action-title');
  expect(req.every(r=>new URL(r.url).hostname==='127.0.0.1'&&r.method==='GET'&&r.body===null)).toBe(true);
 }finally{await c.close()}
});

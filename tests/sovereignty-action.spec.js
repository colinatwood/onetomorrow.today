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
 await expect(page.getByRole('link',{name:'Contact your representative',exact:true})).toHaveAttribute('href','/find-representatives');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 await page.goto('/topics');
 await page.getByRole('searchbox').fill('sovereignty');
 await page.getByLabel('Work status').selectOption('proposed');
 const card=page.locator('[data-topic-card]').filter({has:page.getByRole('heading',{name:'Global popular sovereignty and representative democracy',exact:true})});
 await expect(card).toBeVisible();
 await expect(card.locator('.topic-primary-link')).toHaveAttribute('href','/today#sovereigntyTitle');
});

test('mission-first native contact link opens the unchanged private draft without scripts or external requests',async({browser})=>{
 const ctx=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});const page=await ctx.newPage();const external=[];
 await ctx.route('**/*',route=>{const r=route.request();if(new URL(r.url()).hostname!=='127.0.0.1'||r.method()!=='GET'||r.postData()!==null){external.push(r.url());return route.abort();}return route.continue()});
 try{
  await page.goto('http://127.0.0.1:4173/#local-action-title');
  const contact=page.getByRole('link',{name:'Contact your representative'});await expect(contact).toBeInViewport({ratio:1});
  await expect(page.locator('.mission-statement')).toContainText('global popular sovereignty');
  await expect(page.locator('.local-action-draft,#initialLocalMailto')).toHaveCount(0);
  await contact.focus();await page.keyboard.press('Enter');await expect(page).toHaveURL(/find-representatives$/);
  const mail=page.locator('#quickMailto'),details=page.locator('#quickDraftText');
  await expect(mail).toBeVisible();await expect(details).not.toHaveAttribute('open','');
  await details.locator('summary').focus();await page.keyboard.press('Enter');await expect(details).toHaveAttribute('open','');
  const paras=await details.locator('p').allTextContents();const href=await mail.getAttribute('href');const url=new URL(href);
  expect(url.protocol).toBe('mailto:');expect(url.pathname).toBe('');
  expect([...url.searchParams.keys()]).toEqual(['subject','body']);expect(url.searchParams.get('subject')).toBe(paras[0].replace(/^Subject:\s*/,''));
  expect(url.searchParams.get('body')).toBe(paras.slice(1).join('\n\n'));expect(href.length).toBeLessThan(1800);
  expect(external).toEqual([]);
 }finally{await ctx.close()}
});

test('the reason stays first and the contact pill remains lower right on short mobile and desktop views',async({browser})=>{
 for(const javaScriptEnabled of [true,false])for(const [width,height] of [[320,667],[375,812],[1280,800]]){
  const c=await browser.newContext({javaScriptEnabled,viewport:{width,height},reducedMotion:'reduce'});
  const p=await c.newPage(),external=[];
  await c.route('**/*',r=>{const q=r.request();if(new URL(q.url()).hostname!=='127.0.0.1'||q.method()!=='GET'||q.postData()!==null){external.push(q.url());return r.abort();}return r.continue();});
  try{
   await p.goto('http://127.0.0.1:4173/');await p.evaluate(()=>document.fonts.ready);
   const h=p.locator('#mission-title'),statement=p.locator('.mission-statement'),contact=p.getByRole('link',{name:'Contact your representative'});
   await expect(h).toBeInViewport({ratio:1});await expect(p.locator(".mission-why")).toBeInViewport({ratio:1});await expect(statement).toContainText("global popular sovereignty");await expect(contact).toHaveCount(1);
   expect(await h.evaluate(n=>Boolean(n.compareDocumentPosition(document.querySelector('#local-action-title')) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
   const r=await contact.boundingBox();expect(r.height).toBeGreaterThanOrEqual(44);expect(r.x+r.width).toBeGreaterThanOrEqual(width-32);expect(r.y+r.height).toBeGreaterThanOrEqual(height-32);
   await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));const after=await contact.boundingBox();expect(Math.abs(after.y-r.y)).toBeLessThan(2);
   await p.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
   await expect(contact).toBeInViewport({ratio:1});
   await expect(contact).toHaveAttribute('href','/find-representatives');expect(external).toEqual([]);
  }finally{await c.close()}
 }
});

test('horizons distinguish why, present asks, preparation and long-term destination',async({browser})=>{
 const c=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667},reducedMotion:'reduce'});
 const p=await c.newPage();const req=[];await c.route('**/*',r=>{const q=r.request();req.push({url:q.url(),method:q.method(),body:q.postData()});return new URL(q.url()).hostname==='127.0.0.1'?r.continue():r.abort()});
 try{
  await p.goto('http://127.0.0.1:4173/');
  await expect(p.locator('#local-action-title')).toHaveText('Contact your representative');
  await expect(p.locator('.mission-why')).toContainText('War, environmental harm and concentrated power');
  const today=p.locator('.site-nav').getByRole('link',{name:'Today',exact:true});await expect(today).toHaveAttribute('href','/today');await today.focus();await p.keyboard.press('Enter');
  await expect(p).toHaveURL(/today$/);
  await p.locator('.page-sections summary').click();
  await p.locator('.page-sections a[href="#askToday"]').click();
  await expect(p).toHaveURL(/today#askToday$/);const ask=p.locator('[aria-labelledby="askToday"]');
  await expect(ask.getByRole('heading')).toHaveText('What to ask representatives now');
  for(const text of ['Democratic power:','Peace and the planet:','AI and livelihoods:','Accountability:','If another level has authority','not a claim that a municipality can transfer national sovereignty'])await expect(ask).toContainText(text);
  // The user's latest layout decision moves the thought cloud ahead of detailed asks.
  await expect(p.locator('.horizon-heading').getByRole('link',{name:'Contact your representative',exact:true})).toHaveAttribute('href','/find-representatives');
  await expect(p.locator('.page-sections a[href="#askToday"]')).toHaveCount(1);
  expect(await ask.evaluate(e=>Boolean(e.compareDocumentPosition(document.querySelector('.problem-cloud')) & Node.DOCUMENT_POSITION_PRECEDING))).toBe(true);
  await expect(ask.locator('a[href="/find-representatives"]')).toHaveCount(0);
  await p.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await p.goto('http://127.0.0.1:4173/tomorrow');await expect(p.locator('.manifesto-hero .eyebrow')).toHaveText('Tomorrow · What we are preparing for');await expect(p.locator('.manifesto-hero')).toContainText('not a prerequisite for action today');
  await p.goto('http://127.0.0.1:4173/future');await expect(p.locator('.manifesto-hero .eyebrow')).toHaveText('Future · Where we want to go');await expect(p.locator('.manifesto-hero')).toContainText('not a promise of flight readiness');
  await expect(p.locator('.manifesto-hero').getByRole('link',{name:'Contact your representative',exact:true})).toHaveAttribute('href','/find-representatives');
  expect(req.every(r=>new URL(r.url).hostname==='127.0.0.1'&&r.method==='GET'&&r.body===null)).toBe(true);
 }finally{await c.close()}
});

test('floating contact respects enlarged text, RTL, focused bottom links and short-screen fallback',async({page})=>{
 await page.setViewportSize({width:320,height:667});await page.goto('/');
 await page.locator('.header-options summary').click();await page.selectOption('#languageSelect','ar');await page.locator('.header-options summary').click();
 const contact=page.locator('#local-action-title');await expect(contact).toHaveAttribute('href','/find-representatives');await expect(contact).toBeInViewport({ratio:1});
 expect(await contact.evaluate(n=>getComputedStyle(n).position)).toBe('fixed');
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 // Exercise native keyboard traversal instead of racing a programmatic resize and scroll.
 const last=page.locator('main a').last(),previous=page.locator('main a').nth(-2);
 await previous.scrollIntoViewIfNeeded();await previous.focus();await page.keyboard.press('Tab');await expect(last).toBeFocused();
 await expect(last).toBeInViewport();
 await expect.poll(()=>last.evaluate(n=>{const r=n.getBoundingClientRect(),el=document.elementFromPoint(r.left+Math.min(r.width/2,10),r.top+r.height/2);return el===n||n.contains(el)})).toBe(true);
 await page.setViewportSize({width:667,height:360});await page.evaluate(()=>document.documentElement.style.fontSize='100%');
 await expect(contact).toBeVisible();expect(await contact.evaluate(n=>getComputedStyle(n).position)).toBe('static');
});

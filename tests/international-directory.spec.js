const {test,expect}=require('@playwright/test');

const routes=[
 {country:'ie',title:'Ireland — Find a TD',url:'https://www.oireachtas.ie/en/members/tds/'},
 {country:'sg',title:'Singapore — Current MPs',url:'https://www.parliament.gov.sg/mps/list-of-current-mps'},
 {country:'at',title:'Austria — National Council members',url:'https://www.parlament.gv.at/recherchieren/personen/nationalrat'},
 {country:'nl',title:'Netherlands — House of Representatives members',url:'https://www.tweedekamer.nl/kamerleden_en_commissies/alle_kamerleden'},
 {country:'co',title:'Colombia — House of Representatives',url:'https://www.camara.gov.co/representantes/'},
 {country:'jp',title:'Japan — House of Representatives members',url:'https://www.shugiin.go.jp/internet/itdb_english.nsf/html/statics/member/mem_a.htm'},
 {country:'pe',title:'Peru — Senators and deputies by electoral district',url:'https://senado.congreso.gob.pe/semana-de-representacion-de-senadores-y-diputados/'}
];

test('new national directories filter locally, preserve fallback, disclose disabled sending',async({page,context})=>{
 const external=[];
 await context.route('**/*',route=>{
  const req=route.request();
  if(new URL(req.url()).hostname!=='127.0.0.1'){
   external.push({url:req.url(),method:req.method(),referer:req.headers().referer,body:req.postData()});
   return route.fulfill({status:503,body:'Synthetic directory unavailable'});
  }
  return route.continue();
 });
 await page.goto('/find-representatives');
  await page.locator('#advancedDirectory > summary').click();
  await page.locator('#advancedComposer > summary').click();
 await expect(page.locator('.quick-email')).toContainText('Direct sending from OneTomorrow is currently disabled');
 for(const item of routes){
  await page.selectOption('#finderCountry',item.country);
  await page.selectOption('#finderLevel','national');
  const link=page.getByRole('link',{name:item.title,exact:true});
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href',item.url);
  await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
  await expect(page.locator('#finderAdvice')).toContainText('1 starting point shown');
  await expect(page.locator('#composerRecipient')).toHaveValue('');
  await page.selectOption('#finderLevel','local');
  await expect(link).toBeHidden();
  if (['ie','at','nl','co','pe','jp'].includes(item.country)) {
   await expect(page.locator('#noDirectorySuggestion')).toBeHidden();
   await expect(page.locator('#directoryList li:visible')).toHaveCount(item.country==='co'?2:1);
  } else await expect(page.locator('#noDirectorySuggestion')).toBeVisible();
 }
 expect(external).toEqual([]);
 for(const item of routes.filter(r=>['ie','at','nl'].includes(r.country))){
  await page.selectOption('#finderCountry',item.country);
  await page.selectOption('#finderLevel','regional');
  await expect(page.getByRole('link',{name:'European Union — Members of the European Parliament',exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:item.title,exact:true})).toBeHidden();
 }
 await page.selectOption('#finderCountry','sg');
 await page.selectOption('#finderLevel','national');
 await page.getByRole('link',{name:routes[1].title,exact:true}).click();
 await expect(page.locator('body')).toContainText('Synthetic directory unavailable');
 expect(external).toEqual([{url:routes[1].url,method:'GET',referer:undefined,body:null}]);
});

test('all seven official links are usable without scripts on narrow screens',async({browser})=>{
 const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});
 const page=await context.newPage();
 await page.goto('http://127.0.0.1:4173/find-representatives');
  await page.locator('#advancedDirectory > summary').click();
  await page.locator('#advancedComposer > summary').click();
 await expect(page.getByLabel('Country or territory')).toBeDisabled();
 for(const item of routes){
  const link=page.getByRole('link',{name:item.title,exact:true});
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href',item.url);
  await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
 }
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 await context.close();
});

test('new national directory clicks carry no selection, address or referrer',async({page,context})=>{
 const requests=[];
 await context.route('**/*',route=>{
  const req=route.request();
  if(new URL(req.url()).hostname!=='127.0.0.1'){
   requests.push({url:req.url(),method:req.method(),referer:req.headers().referer,body:req.postData()});
   return route.fulfill({status:503,body:'Synthetic directory unavailable'});
  }
  return route.continue();
 });
 for(const item of routes.filter(r=>['at','nl','co','jp','pe'].includes(r.country))){
  await page.goto('/find-representatives');
  await page.locator('#advancedDirectory > summary').click();
  await page.locator('#advancedComposer > summary').click();
  await page.selectOption('#finderCountry',item.country);
  await page.selectOption('#finderLevel','national');
  await page.getByRole('link',{name:item.title,exact:true}).click();
  await expect(page.locator('body')).toContainText('Synthetic directory unavailable');
 }
 expect(requests).toEqual(routes.filter(r=>['at','nl','co','jp','pe'].includes(r.country)).map(r=>({url:r.url,method:'GET',referer:undefined,body:null})));
});

test('advanced draft remains mailto-only even when a direct-send service is available',async({page,context})=>{
 const requests=[];
 await context.route('**/*',route=>{
  const r=route.request();requests.push({url:r.url(),method:r.method(),body:r.postData()});
  if(new URL(r.url()).pathname==='/api/representative-send')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({enabled:true,recipients:['office@example.gov']})});
  if(new URL(r.url()).hostname!=='127.0.0.1')return route.abort();
  return route.continue();
 });
 await page.setViewportSize({width:320,height:667});
 await page.goto('/find-representatives');
 await page.locator('#advancedComposer > summary').focus();await page.keyboard.press('Enter');
 await expect(page.locator('#composer')).toBeVisible();
 await expect(page.locator('#directSendArea,#enableDirectSend,#directReply,#directSendButton')).toHaveCount(0);
 await expect(page.getByRole('heading',{name:'What happens to your information'}).locator('..')).toContainText('OneTomorrow does not send it or receive those entries');
 await page.locator('#composerRecipient').fill('office@example.gov');
 await page.locator('#composerSubject').fill('Private test subject');
 await page.locator('#composerMessage').fill('Private test message');
 const href=await page.locator('#composeEmail').getAttribute('href');
 const draft=new URL(href);expect(draft.protocol).toBe('mailto:');expect(decodeURIComponent(draft.pathname)).toBe('office@example.gov');
 expect(draft.searchParams.get('subject')).toBe('Private test subject');expect(draft.searchParams.get('body')).toBe('Private test message');
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 await page.locator('#clearComposer').click();
 await expect(page.locator('#composerRecipient')).toHaveValue('');
 await expect(page.locator('#composerMessage')).toHaveValue('');
 await expect(page.locator('#composeEmail')).toBeHidden();
 expect(requests.every(r=>new URL(r.url).hostname==='127.0.0.1'&&r.method==='GET'&&r.body===null&&!/direct-representative-send|api\/representative-send|Private.test|office%40example/.test(r.url))).toBe(true);
});

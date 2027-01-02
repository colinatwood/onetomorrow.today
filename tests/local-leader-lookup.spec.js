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
 await country.selectOption('au');await expect(page.locator('#quickLocalRoutes li:visible')).toHaveCount(0);
 await expect(page.locator('#finderRegion')).toBeVisible();
 await page.selectOption('#finderRegion','nsw');await expect(page.locator('#quickLocalRoutes li:visible')).toHaveCount(1);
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
  await expect(p.locator('#finderCountry')).toBeDisabled();await expect(p.locator('#quickLocalRoutes li:visible')).toHaveCount(71);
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
 ['vn','Vietnam (Cà Mau) · Commune and ward websites','Vietnam, Cà Mau — Commune and ward websites','https://dabac.camau.gov.vn/lien-ket-website'],
 ['sk','Slovakia · Local office directory','Slovakia — Local office directory','https://www.slovensko.sk/sk/institucie/miestne-urady/'],
 ['cy','Cyprus · Municipal association directory','Cyprus — Municipal association directory','https://ucm.org.cy/en/municipalities/'],
 ['ie','Ireland · Find your local authority','Ireland — Find your local authority','https://www.localgov.ie/find-my-local-authority'],
 ['nl','Netherlands · Municipal directory','Netherlands — Municipal directory','https://organisaties.overheid.nl/Gemeenten/'],
 ['in','India · Local government websites','India — Local government websites','https://igod.gov.in/leg/L008/organizations'],
 ['rw', 'Rwanda · District government websites', 'Rwanda — District government websites', 'https://www.gov.rw/government/directory/local-government'],
 ['is', 'Iceland · Municipal profiles', 'Iceland — Municipal profiles', 'https://www.samband.is/sveitarfelog'],
 ['ee', 'Estonia · Municipal government websites', 'Estonia — Municipal government websites', 'https://www.siseministeerium.ee/en/local-governments'],
 ['ec', 'Ecuador · Municipal mayor directory (2023–2027)', 'Ecuador — Municipal mayor directory (2023–2027)', 'https://ame.gob.ec/https-ame-gob-ec-wp-content-uploads-2025-08-alcaldes_compressed-2-pdf/'],
 ['bd', 'Bangladesh · Subdistrict government websites', 'Bangladesh — Subdistrict government websites', 'https://bangladesh.gov.bd/views/upazila-list'],
 ['si','Slovenia · Municipal directory','Slovenia — Municipal directory','https://www.gov.si/podrocja/drzava-in-druzba/lokalna-samouprava-in-regionalni-razvoj/lokalna-samouprava/obcine/'],
 ['cz','Czechia · Local authority register','Czechia — Local authority register','https://www.czechpoint.cz/sovm/organy-uzemni-samospravy'],
 ['lk','Sri Lanka · Local authority websites','Sri Lanka — Local authority websites','https://www.gov.lk/webdirectory/localauthority'],
 ['kr','South Korea · Local government websites','South Korea — Local government websites','https://www.mois.go.kr/frt/sub/a04/localGovernment/screen.do'],
 ['tw','Taiwan · County and city government websites','Taiwan — County and city government websites','https://tnland.tainan.gov.tw/en/News_Link.aspx?n=31317&sms=23344'],
 ['cr','Costa Rica · Municipal transparency websites','Costa Rica — Municipal transparency websites','https://www.dhr.go.cr/red_de_transparencia/instituciones_en_la_red.aspx'],
 ['jm','Jamaica · Local authority locations','Jamaica — Local authority locations','https://www.localgovjamaica.gov.jm/local-authority-locations/'],
 ['jp','Japan · Find your municipality','Japan — Municipal website map and list','https://www.j-lis.go.jp/spd/map-search/cms_1069.html'],
 ['gh','Ghana · Find your district assembly','Ghana — District assembly directory','https://mlgcra.gov.gh/public/regions'],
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
  if(code==='au')await page.selectOption('#finderRegion','qld');
  if(code==='vn')await page.selectOption('#finderRegion','ca-mau');
  const link=page.locator('#quickLocalRoutes').getByRole('link',{name:quick,exact:true});
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href',url);
  await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
  if(code==='vn'){await expect(link.locator('..')).toContainText('Cà Mau only');await expect(link.locator('..')).toContainText('older links may be obsolete');}
  if(code==='sk'){await expect(link.locator('..')).toContainText('region and district');await expect(link.locator('..')).toContainText('Not an address match or a list of elected representatives');}
  if(code==='cy'){await expect(link.locator('..')).toContainText('by district');await expect(link.locator('..')).toContainText('does not establish present administrative control, complete island coverage or an address match');}
  if(code==='is'){await expect(link.locator('..')).toContainText('by region');await expect(link.locator('..')).toContainText('confirm the current elected office');}
  if(code==='ee'){await expect(link.locator('..')).toContainText('by county');await expect(link.locator('..')).toContainText('legacy HTTP');await expect(link.locator('..')).toContainText('verify the responsible elected office');}
  if(code==='rw'){await expect(link.locator('..')).toContainText('Not a sector or village lookup');await expect(link.locator('..')).toContainText('legacy HTTP');}
  if(code==='ec'){await expect(link.locator('..')).toContainText('2023–2027 term');await expect(link.locator('..')).toContainText('may not reflect vacancies or changes');}
  if(code==='bd'){await expect(link.locator('..')).toContainText('administrative offices, not a directory of elected representatives');}
  if(code==='si'){await expect(link.locator('..')).toContainText('Slovene-language directory');await expect(link.locator('..')).toContainText('Some links use HTTP');}
  if(code==='cz'){await expect(link.locator('..')).toContainText('self-government register');await expect(link.locator('..')).toContainText('not an address match');}
  if(code==='lk'){await expect(link.locator('..')).toContainText('Pradeshiya Sabhas');await expect(link.locator('..')).toContainText('Coverage of websites is limited');}
  if(code==='kr'){await expect(link.locator('..')).toContainText('Korean-language');await expect(link.locator('..')).toContainText('city, county and district');}
  if(code==='tw'){await expect(link.locator('..')).toContainText('not a township or district lookup');}
  if(code==='cr'){await expect(link.locator('..')).toContainText('participating municipal websites');await expect(link.locator('..')).toContainText('Coverage is limited');}
  if(code==='jp'){await expect(link.locator('..')).toContainText('map or text list (Japanese)');await expect(link.locator('..')).toContainText('not an address match');}
  if(code==='in'){await expect(link.locator('..')).toContainText('not comprehensive coverage');await expect(link.locator('..')).toContainText('verify',{ignoreCase:true});}
  if(code==='gh'){await expect(link.locator('..')).toContainText('locate its official public website');await expect(link.locator('..')).toContainText('not an address match');await expect(link.locator('..')).toContainText('executives and elected assembly members have different roles');}
  await expect(page.locator('#quickLocalRoutes li:visible')).toHaveCount(1);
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
  expect(quick).toHaveLength(71);
  expect(new Set(quick.map(r=>r.code)).size).toBe(50);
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

test('conditional region selector shows one route, resets between countries and leaves no location footprint',async({page,context})=>{
 const external=[];
 await context.route('**/*',route=>{
  const req=route.request();
  if(new URL(req.url()).hostname!=='127.0.0.1'){
   external.push({url:req.url(),method:req.method(),referrer:req.headers().referer,body:req.postData()});
   return route.fulfill({status:200,body:'Synthetic regional directory'});
  }
  return route.continue();
 });
 await page.goto('/find-representatives');
 await page.setViewportSize({width:320,height:667});
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');
 const country=page.locator('#finderCountry'),region=page.locator('#finderRegion'),visible=page.locator('#quickLocalRoutes li:visible');
 const storage=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
 await expect(region).toBeHidden();
 await country.selectOption('au');
 await expect(region).toBeVisible();await expect(region).toBeEnabled();
 await expect(region).toHaveValue('');await expect(visible).toHaveCount(0);
 await expect(page.locator('#quickLookupStatus')).toContainText('Only areas with verified');
 await expect(region.locator('option')).toHaveCount(10);
 for(const [reg,scope] of [['wa','Western Australia only'],['nt','Northern Territory only'],['act','ACT has no local councils'],['qld','Queensland only'],['nsw','NSW'],['vic','Victoria only'],['sa','South Australia only'],['tas','Tasmania only']]){
  await region.selectOption(reg);await expect(visible).toHaveCount(1);await expect(visible).toContainText(scope);
  await expect(page.locator('#quickLookupFallback')).toBeHidden();
 }
 await region.selectOption('other');await expect(visible).toHaveCount(0);await expect(page.locator('#quickLookupFallback')).toBeVisible();
 await country.selectOption('ca');await expect(region).toHaveValue('');await expect(region.locator('option')).toHaveCount(10);
 await region.selectOption('bc');await expect(visible).toContainText('British Columbia');
 await region.selectOption('qc');await expect(visible).toContainText('Québec only');
 await region.selectOption('sk');await expect(visible).toContainText('Saskatchewan only');
 await region.selectOption('nb');await expect(visible).toContainText('New Brunswick only');
 await region.selectOption('nl');await expect(visible).toContainText('Newfoundland and Labrador only');
 await region.selectOption('nt');await expect(visible).toContainText('Northwest Territories only');
 await region.selectOption('ns');await expect(visible).toContainText('Nova Scotia only');
 await region.selectOption('ab');await expect(visible).toHaveCount(2);await expect(visible.first()).toContainText('partial coverage, not all rural municipalities');await expect(visible.last()).toContainText('partial rural coverage');
 await country.selectOption('ie');await expect(region).toBeHidden();await expect(visible).toHaveCount(1);
 await country.selectOption('au');await expect(region).toHaveValue('');await expect(visible).toHaveCount(0);
 await page.locator('#advancedComposer > summary').click();
 await page.locator('#clearComposer').click();await expect(region).toBeHidden();
 await country.selectOption('ca');await expect(region).toHaveValue('');
 await region.selectOption('qc');await expect(visible).toHaveCount(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(storage);
 expect(external).toEqual([]);
 const url='https://www.quebec.ca/gouvernement/portrait-quebec/repertoire-municipalites';
 await visible.getByRole('link').click();await expect(page.locator('body')).toHaveText('Synthetic regional directory');
 expect(external).toEqual([{url,method:'GET',referrer:undefined,body:null}]);
});

test('blocked new enhancement leaves all local links visible, no unusable region selector',async({page})=>{
 await page.route('**/assets/local-leader-lookup-v7.js',route=>route.abort());
 await page.goto('/find-representatives');
 await expect(page.locator('#finderRegion')).toBeHidden();
 await expect(page.locator('#quickLocalRoutes li:visible')).toHaveCount(71);
 await expect(page.locator('#quickMailto')).toBeVisible();
});

test('eight expanded regional links are exact, accessible and only navigate when chosen',async({page,context})=>{
 const AxeBuilder=require('@axe-core/playwright').default;
 const routes=[
  ['au','wa','https://www.mycouncil.wa.gov.au/'],
  ['au','nt','https://nt.gov.au/community/local-councils-remote-communities-and-homelands/find-your-council'],
  ['au','act','https://www.parliament.act.gov.au/members/find'],
  ['au','sa','https://www.ecsa.sa.gov.au/electoral-districts/council-boundaries?catid=11%3Aelectoral-districts&id=102%3Acouncil-websites&view=article'],
  ['au','tas','https://www.justice.tas.gov.au/local-government/tasmanian-council-directory'],
  ['ca','qc','https://www.quebec.ca/gouvernement/portrait-quebec/repertoire-municipalites'],
  ['ca','sk','https://www.saskatchewan.ca/government/municipal-administration/municipal-directory'],
  ['ca','nb','https://www.gnb.ca/en/topic/family-home-community/communty-local-gov/contacts.html']
 ];
 const requests=[];
 await context.route('**/*',route=>{
  const req=route.request();
  if(new URL(req.url()).hostname!=='127.0.0.1'){
   requests.push({url:req.url(),method:req.method(),body:req.postData(),referrer:req.headers().referer});
   return route.fulfill({status:200,body:'Directory'});
  }
  return route.continue();
 });
 await page.setViewportSize({width:320,height:667});
 for(const [i,[country,region,url]] of routes.entries()){
  await page.goto('/find-representatives');
  await page.selectOption('#finderCountry',country);
  const control=page.getByRole('combobox',{name:'State, province, region or territory'});
  await expect(control).toBeVisible();expect((await control.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await control.focus();await expect(control).toBeFocused();
  await control.selectOption(region);
  const link=page.locator('#quickLocalRoutes li:visible a');
  await expect(link).toHaveAttribute('href',url);
  await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
  if(region==='act'){
   await page.locator('#advancedDirectory > summary').click();
   await page.selectOption('#finderLevel','state');
   await expect(page.locator('#directoryList').getByRole('link',{name:'Australia, ACT — Find members by suburb',exact:true})).toBeVisible();
  }
  if(i===0||region==='sa'||region==='tas'||region==='qc'||region==='sk'||region==='nb'){
   const result=await new AxeBuilder({page}).include('.quick-lookup').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
   expect(result.violations.filter(v=>['serious','critical'].includes(v.impact))).toEqual([]);
  }
  expect(requests).toHaveLength(i);
  await link.click();await expect(page.locator('body')).toHaveText('Directory');
 }
 expect(requests).toEqual(routes.map(r=>({url:r[2],method:'GET',body:null,referrer:undefined})));
});

test('additional municipal directories and NZ map-free alternative remain compact, private and mirrored',async({page,context})=>{
 const external=[];
 await context.route('**/*',route=>{
  const req=route.request();
  if(new URL(req.url()).hostname!=='127.0.0.1'){
   external.push({url:req.url(),method:req.method(),body:req.postData(),referrer:req.headers().referer});
   return route.fulfill({status:200,body:'Synthetic local directory'});
  }
  return route.continue();
 });
 const cases=[
  ['es','Spain · Municipal directory','Spain — Municipal directory','https://administracion.gob.es/espanaadmon/quienesquien/entidades-locales-ayuntamientos-estructuras-y-directorios','province and municipality',1],
  ['dk','Denmark · Find your municipality','Denmark — Find your municipality','https://www.borger.dk/Om-borger-dk/Find-en-myndighed','Choose your municipality by name',1],
  ['pt','Portugal · Municipal leaders and contacts','Portugal — Municipal leaders and contacts','https://portalautarquico.dgal.gov.pt/pt-PT/administracao-local/entidades-autarquicas/municipios/','XLSX (about 81 KB)',1],
  ['se','Sweden · Municipal websites','Sweden — Municipal websites','https://skr.se/kommunerochregioner/kommunerlista.8288.html','government-recommended SKR',1],
  ['fi','Finland · Find a local public office','Finland — Find a local public office','https://www.suomi.fi/organization','Some city profiles are large',1],
  ['de','Germany · Municipal administration contacts','Germany — Municipal administration contacts','https://www.statistikportal.de/de/veroeffentlichungen/anschriftenverzeichnis','1.72 MiB, dated 31 January 2026',1],
  ['pe','Peru · Provincial and district municipalities','Peru — Provincial and district municipalities','https://www.gob.pe/institucion/inei/informes-publicaciones/3908763-directorio-nacional-de-municipalidades-provinciales-y-distritales-noviembre-2025','December 2026 XLSX (about 237 KB',1],
  ['pl','Poland · Municipal directory','Poland — Municipal directory','https://www.gov.pl/web/mswia/baza-jst','PDF (5.88 MB)',1],
  ['nz','New Zealand · Browse council websites','New Zealand — Browse council websites','https://www.lgnz.co.nz/local-government-in-nz/councils-in-aotearoa/council-websites-and-maps/','No map required',2],
  ['nz','New Zealand · Find your council','New Zealand — Find your council','https://www.lgc.govt.nz/about-us/about-local-government-in-new-zealand/','geographic boundary viewer',2]
 ];
 await page.setViewportSize({width:320,height:667});
 for(const [i,[code,name,advanced,url,scope,count]] of cases.entries()){
  await page.goto('/find-representatives');
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  const storage=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
  await page.selectOption('#finderCountry',code);
  await expect(page.locator('#finderRegion')).toBeHidden();
  await expect(page.locator('#quickLocalRoutes li:visible')).toHaveCount(count);
  await expect(page.locator('#quickLookupFallback')).toBeHidden();
  const link=page.locator('#quickLocalRoutes').getByRole('link',{name,exact:true});
  await expect(link).toBeVisible();
  await expect(link.locator('..')).toContainText(scope);
  await expect(link).toHaveAttribute('href',url);
  await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
  await page.locator('#advancedDirectory > summary').click();
  await page.selectOption('#finderLevel','local');
  const mirror=page.locator('#directoryList').getByRole('link',{name:advanced,exact:true});
  await expect(mirror).toBeVisible();await expect(mirror).toHaveAttribute('href',url);
  await expect(mirror).toHaveAttribute('referrerpolicy','no-referrer');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(storage);
  expect(external).toHaveLength(i);
  await link.click();
  await expect(page.locator('body')).toHaveText('Synthetic local directory');
 }
 expect(external).toEqual(cases.map(r=>({url:r[3],method:'GET',body:null,referrer:undefined})));
});

test('Australia offers all six states and two mainland territories while preserving an unlisted-area fallback',async({page})=>{
 await page.setViewportSize({width:320,height:667});await page.goto('/find-representatives');
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');
 const storage=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
 await page.selectOption('#finderCountry','au');
 const region=page.locator('#finderRegion');
 expect(await region.locator('option').evaluateAll(nodes=>nodes.map(n=>[n.value,n.textContent]))).toEqual([
  ['','Choose your area'],['act','Australian Capital Territory'],['nsw','New South Wales'],['nt','Northern Territory'],['qld','Queensland'],['sa','South Australia'],['tas','Tasmania'],['vic','Victoria'],['wa','Western Australia'],['other','My area is not listed']
 ]);
 await page.selectOption('#finderRegion','sa');
 const sa=page.locator('#quickLocalRoutes li:visible a');
 await expect(sa).toHaveAttribute('href','https://www.ecsa.sa.gov.au/electoral-districts/council-boundaries?catid=11%3Aelectoral-districts&id=102%3Acouncil-websites&view=article');
 await expect(sa).toHaveAttribute('referrerpolicy','no-referrer');
 await page.locator('#advancedDirectory > summary').click();await page.selectOption('#finderLevel','local');
 await expect(page.locator('#directoryList').getByRole('link',{name:'Australia, South Australia — Council websites',exact:true})).toHaveAttribute('href',await sa.getAttribute('href'));
 await page.selectOption('#finderRegion','tas');
 const tas=page.locator('#quickLocalRoutes li:visible a');
 await expect(tas).toHaveAttribute('href','https://www.justice.tas.gov.au/local-government/tasmanian-council-directory');
 await expect(page.locator('#directoryList').getByRole('link',{name:'Australia, Tasmania — Council directory',exact:true})).toHaveAttribute('href',await tas.getAttribute('href'));
 await page.selectOption('#finderRegion','other');await expect(page.locator('#quickLookupFallback')).toBeVisible();
 await expect(page.locator('#quickLocalRoutes li:visible')).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(storage);
});

test('Canada presents six verified provincial and territorial starting points with an explicit fallback for the rest',async({page,context})=>{
 const external=[];
 await context.route('**/*',route=>{
  const req=route.request();
  if(new URL(req.url()).hostname!=='127.0.0.1'){
   external.push({url:req.url(),method:req.method(),body:req.postData(),referrer:req.headers().referer});
   return route.fulfill({status:200,body:'Synthetic provincial directory'});
  }return route.continue();
 });
 await page.setViewportSize({width:320,height:667});
 const cases=[
  ['sk','Canada, Saskatchewan — Municipal directory','https://www.saskatchewan.ca/government/municipal-administration/municipal-directory','Saskatchewan only'],
  ['nb','Canada, New Brunswick — Local government contacts','https://www.gnb.ca/en/topic/family-home-community/communty-local-gov/contacts.html','New Brunswick only'],
  ['nl','Canada, Newfoundland and Labrador — Municipal and community directory','https://www.gov.nl.ca/mca/municipal-directory/','Newfoundland and Labrador only'],
  ['nt','Canada, Northwest Territories — Community government profiles','https://gnwt.ca/communities/community-governments/profiles-and-contacts','Northwest Territories only'],
  ['ns','Canada, Nova Scotia — Municipal directory','https://nsfm.ca/membership-directory.html','Nova Scotia only'],
  ['ab','Canada, Alberta — Municipal member websites','https://www.abmunis.ca/membership/regular-members','Alberta only'],
  ['ab','Canada, Alberta — Rural municipal member websites','https://rmalberta.com/about/members/','Alberta only']
 ];
 for(const [i,[code,advanced,url,scope]] of cases.entries()){
  await page.goto('/find-representatives');
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  const storage=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
  await page.selectOption('#finderCountry','ca');
  const region=page.locator('#finderRegion');
  expect(await region.locator('option').evaluateAll(nodes=>nodes.map(n=>[n.value,n.textContent]))).toEqual([
   ['','Choose your area'],['ab','Alberta'],['bc','British Columbia'],['nb','New Brunswick'],['nl','Newfoundland and Labrador'],['nt','Northwest Territories'],['ns','Nova Scotia'],['qc','Québec'],['sk','Saskatchewan'],['other','My area is not listed']
  ]);
  await region.selectOption('other');await expect(page.locator('#quickLookupFallback')).toBeVisible();
  await expect(page.locator('#quickLocalRoutes li:visible')).toHaveCount(0);
  await region.selectOption(code);await expect(page.locator('#quickLookupFallback')).toBeHidden();
  const rows=page.locator('#quickLocalRoutes li:visible');await expect(rows).toHaveCount(code==='ab'?2:1);
  const row=rows.filter({has:page.locator('a[href='+JSON.stringify(url)+']')});await expect(row).toHaveCount(1);await expect(row).toContainText(scope);
  const link=row.getByRole('link');await expect(link).toHaveAttribute('href',url);await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
  await page.locator('#advancedDirectory > summary').click();await page.selectOption('#finderLevel','local');
  const mirror=page.locator('#directoryList').getByRole('link',{name:advanced,exact:true});await expect(mirror).toBeVisible();await expect(mirror).toHaveAttribute('href',url);await expect(mirror).toHaveAttribute('referrerpolicy','no-referrer');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(storage);
  expect(external).toHaveLength(i);
  await link.click();await expect(page.locator('body')).toHaveText('Synthetic provincial directory');
 }
 expect(external).toEqual(cases.map(r=>({url:r[2],method:'GET',body:null,referrer:undefined})));
});

test('Belgium shows only the verified regions and provides a private missing-area fallback',async({page,context})=>{
 const external=[];await context.route('**/*',r=>{
  const req=r.request();if(new URL(req.url()).hostname!=='127.0.0.1'){external.push({url:req.url(),method:req.method(),body:req.postData(),referrer:req.headers().referer});return r.fulfill({status:200,body:'Synthetic Belgian directory'})}return r.continue()
 });
 const cases=[
  ['bru','Belgium, Brussels — Municipal websites','https://be.brussels/en/about-region/structure-and-organisations/local-authorities-and-municipalities/municipalities','Brussels-Capital Region only'],
  ['vlg','Belgium, Flanders — Municipal directory','https://www.vlaanderen.be/gemeenten-en-provincies/overzicht-van-vlaamse-steden-en-gemeenten','Flanders only'],
  ['wal', 'Belgium, Wallonia — Municipal profiles', 'https://www.uvcw.be/fiches-locales/', 'Wallonia only']
 ];
 await page.setViewportSize({width:320,height:667});
 for(const [i,[code,advanced,url,scope]] of cases.entries()){
  await page.goto('/find-representatives');await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  const storage=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
  await page.selectOption('#finderCountry','be');const region=page.locator('#finderRegion'),visible=page.locator('#quickLocalRoutes li:visible');
  await expect(region).toBeVisible();await expect(region).toHaveValue('');await expect(visible).toHaveCount(0);
  expect(await region.locator('option').evaluateAll(nodes=>nodes.map(n=>[n.value,n.textContent]))).toEqual([['','Choose your area'],['bru','Brussels-Capital Region'],['vlg','Flanders'],['wal','Wallonia'],['other','My area is not listed']]);
  await region.selectOption('other');await expect(page.locator('#quickLookupFallback')).toBeVisible();await expect(visible).toHaveCount(0);
  await region.selectOption(code);await expect(page.locator('#quickLookupFallback')).toBeHidden();await expect(visible).toHaveCount(1);await expect(visible).toContainText(scope);
  const link=visible.getByRole('link');await expect(link).toHaveAttribute('href',url);await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
  await page.locator('#advancedDirectory > summary').click();await page.selectOption('#finderLevel','local');
  const mirror=page.locator('#directoryList').getByRole('link',{name:advanced,exact:true});await expect(mirror).toBeVisible();await expect(mirror).toHaveAttribute('href',url);await expect(mirror).toHaveAttribute('referrerpolicy','no-referrer');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(storage);
  expect(external).toHaveLength(i);await link.click();await expect(page.locator('body')).toHaveText('Synthetic Belgian directory');
 }
 expect(external).toEqual(cases.map(r=>({url:r[2],method:'GET',body:null,referrer:undefined})));
});

test('Colombia shows only the verified regions and provides a private missing-area fallback',async({page,context})=>{
 const external=[];await context.route('**/*',r=>{
  const req=r.request();if(new URL(req.url()).hostname!=='127.0.0.1'){external.push({url:req.url(),method:req.method(),body:req.postData(),referrer:req.headers().referer});return r.fulfill({status:200,body:'Synthetic Colombian directory'})}return r.continue()
 });
 const cases=[
  ['ces','Colombia, Cesar — Municipal directory','https://cesar.gov.co/d/es/nosotros/el-departamento/perfil-economico/45-institucional/2800-artmenentdirmun','Cesar only.'],
  ['san','Colombia, Santander — Municipal directory','https://santander.gov.co/publicaciones/10646/directorio-de-municipios/','Santander only.']
 ];
 await page.setViewportSize({width:320,height:667});
 for(const [i,[code,advanced,url,scope]] of cases.entries()){
  await page.goto('/find-representatives');await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  const storage=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
  await page.selectOption('#finderCountry','co');const region=page.locator('#finderRegion'),visible=page.locator('#quickLocalRoutes li:visible');
  await expect(region).toBeVisible();await expect(region).toHaveValue('');await expect(visible).toHaveCount(0);
  expect(await region.locator('option').evaluateAll(nodes=>nodes.map(n=>[n.value,n.textContent]))).toEqual([['','Choose your area'],['ces','Cesar'],['san','Santander'],['other','My area is not listed']]);
  await region.selectOption('other');await expect(page.locator('#quickLookupFallback')).toBeVisible();await expect(visible).toHaveCount(0);
  await region.selectOption(code);await expect(page.locator('#quickLookupFallback')).toBeHidden();await expect(visible).toHaveCount(1);await expect(visible).toContainText(scope);
  const link=visible.getByRole('link');await expect(link).toHaveAttribute('href',url);await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
  await page.locator('#advancedDirectory > summary').click();await page.selectOption('#finderLevel','local');
  const mirror=page.locator('#directoryList').getByRole('link',{name:advanced,exact:true});await expect(mirror).toBeVisible();await expect(mirror).toHaveAttribute('href',url);await expect(mirror).toHaveAttribute('referrerpolicy','no-referrer');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(storage);
  expect(external).toHaveLength(i);await link.click();await expect(page.locator('body')).toHaveText('Synthetic Colombian directory');
 }
 expect(external).toEqual(cases.map(r=>({url:r[2],method:'GET',body:null,referrer:undefined})));
});

test('Philippines verified provinces require an explicit area choice and preserves other-area fallback',async({page,context,browser})=>{
 const url='https://region1.dilg.gov.ph/index.php/2016-04-28-14-43-07/lgus-of-region-1-websites/2-uncategorised/291-ilocos-norte-provincial-cities-and-municipalities-websites';
 const external=[];await context.route('**/*',route=>{const req=route.request();if(new URL(req.url()).hostname!=='127.0.0.1'){external.push({url:req.url(),method:req.method(),body:req.postData(),referrer:req.headers().referer});return route.fulfill({status:200,body:'Synthetic provincial directory'});}return route.continue()});
 await page.setViewportSize({width:320,height:667});await page.goto('/find-representatives');
 const before=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
 await page.selectOption('#finderCountry','ph');const region=page.locator('#finderRegion'),rows=page.locator('#quickLocalRoutes li:visible');
 await expect(region).toBeEnabled();await expect(region).toBeVisible();await expect(rows).toHaveCount(0);
 expect(await region.locator('option').evaluateAll(nodes=>nodes.map(n=>[n.value,n.textContent]))).toEqual([['','Choose your area'],['ilocos-norte','Ilocos Norte'],['ilocos-sur','Ilocos Sur'],['other','My area is not listed']]);
 await region.selectOption('other');await expect(rows).toHaveCount(0);await expect(page.locator('#quickLookupFallback')).toBeVisible();
 await region.selectOption('ilocos-norte');await expect(rows).toHaveCount(1);await expect(rows).toContainText('Ilocos Norte only');await expect(rows).toContainText('provincial profiles');await expect(page.locator('#quickLookupFallback')).toBeHidden();
 const link=rows.locator('a');await expect(link).toHaveAttribute('href',url);await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
 await page.locator('#advancedDirectory > summary').click();await page.selectOption('#finderLevel','local');const counterpart=page.locator('#directoryList').getByRole('link',{name:'Philippines, Ilocos Norte — Local government websites',exact:true});await expect(counterpart).toBeVisible();await expect(counterpart).toHaveAttribute('href',url);
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(before);expect(external).toEqual([]);
 await link.click();await expect(page.locator('body')).toHaveText('Synthetic provincial directory');expect(external).toEqual([{url,method:'GET',body:null,referrer:undefined}]);
 const c=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});try{const p=await c.newPage();await p.goto('http://127.0.0.1:4173/find-representatives');const noScript=p.locator('#quickLocalRoutes').getByRole('link',{name:'Philippines (Ilocos Norte) · Local government websites'});await expect(noScript).toBeVisible();await expect(noScript).toHaveAttribute('href',url);await expect(noScript.locator('..')).toContainText('Ilocos Norte only');}finally{await c.close()}
});

test('Brazil single verified state requires an explicit area choice and preserves other-area fallback',async({page,context,browser})=>{
 const url='https://www.parana.pr.gov.br/Pagina/Sites-das-Prefeituras-e-Camaras-Municipais';
 const external=[];await context.route('**/*',route=>{const req=route.request();if(new URL(req.url()).hostname!=='127.0.0.1'){external.push({url:req.url(),method:req.method(),body:req.postData(),referrer:req.headers().referer});return route.fulfill({status:200,body:'Synthetic provincial directory'});}return route.continue()});
 await page.setViewportSize({width:320,height:667});await page.goto('/find-representatives');
 const before=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
 await page.selectOption('#finderCountry','br');const region=page.locator('#finderRegion'),rows=page.locator('#quickLocalRoutes li:visible');
 await expect(region).toBeEnabled();await expect(region).toBeVisible();await expect(rows).toHaveCount(0);
 expect(await region.locator('option').evaluateAll(nodes=>nodes.map(n=>[n.value,n.textContent]))).toEqual([['','Choose your area'],['pr','Paraná'],['other','My area is not listed']]);
 await region.selectOption('other');await expect(rows).toHaveCount(0);await expect(page.locator('#quickLookupFallback')).toBeVisible();
 await region.selectOption('pr');await expect(rows).toHaveCount(1);await expect(rows).toContainText('Paraná only');await expect(rows).toContainText('Some links use HTTP');await expect(page.locator('#quickLookupFallback')).toBeHidden();
 const link=rows.locator('a');await expect(link).toHaveAttribute('href',url);await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
 await page.locator('#advancedDirectory > summary').click();await page.selectOption('#finderLevel','local');const counterpart=page.locator('#directoryList').getByRole('link',{name:'Brazil, Paraná — Municipal and council websites',exact:true});await expect(counterpart).toBeVisible();await expect(counterpart).toHaveAttribute('href',url);
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(before);expect(external).toEqual([]);
 await link.click();await expect(page.locator('body')).toHaveText('Synthetic provincial directory');expect(external).toEqual([{url,method:'GET',body:null,referrer:undefined}]);
 const c=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});try{const p=await c.newPage();await p.goto('http://127.0.0.1:4173/find-representatives');const noScript=p.locator('#quickLocalRoutes').getByRole('link',{name:'Brazil (Paraná) · Municipal and council websites'});await expect(noScript).toBeVisible();await expect(noScript).toHaveAttribute('href',url);await expect(noScript.locator('..')).toContainText('Paraná only');}finally{await c.close()}
});

test('quick local misses offer only actual other levels with explicit scope and private keyboard handoff',async({page,context,browser})=>{
 const external=[];await context.route('**/*',route=>{const req=route.request();if(new URL(req.url()).hostname!=='127.0.0.1'){external.push(req.url());return route.fulfill({status:200,body:'Synthetic official page'});}return route.continue()});
 await page.setViewportSize({width:320,height:667});await page.goto('/find-representatives');
 const country=page.locator('#finderCountry'),region=page.locator('#finderRegion'),other=page.locator('#quickOtherLevels'),level=page.locator('#finderLevel'),advanced=page.locator('#advancedDirectory');
 const before=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
 const mail=await page.locator('#quickMailto').getAttribute('href');
 await expect(other).toBeHidden();await country.selectOption('br');await expect(other).toBeHidden();
 await region.selectOption('pr');await expect(other).toBeHidden();
 await region.selectOption('other');await expect(other).toBeVisible();await expect(page.locator('#quickLookupFallback')).toBeVisible();
 await expect(other).toContainText('not substitutes for a local representative');await expect(other.getByRole('button')).toHaveCount(1);
 const national=other.getByRole('button',{name:'National options'});await expect(national).toBeVisible();expect((await national.boundingBox()).height).toBeGreaterThanOrEqual(44);
 await expect(advanced).not.toHaveAttribute('open','');await expect(level).toHaveValue('local');
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 await national.focus();await page.keyboard.press('Enter');await expect(advanced).toHaveAttribute('open','');await expect(level).toBeFocused();await expect(level).toHaveValue('national');
 await expect(country).toHaveValue('br');await expect(region).toHaveValue('other');await expect(page.locator('#quickLocalRoutes li:visible')).toHaveCount(0);
 await expect(page.getByRole('link',{name:'Brazil — Chamber of Deputies',exact:true})).toBeVisible();await expect(page.getByRole('link',{name:'Brazil, Paraná — Municipal and council websites',exact:true})).toBeHidden();
 await country.selectOption('bg');await expect(other.getByRole('button')).toHaveCount(1);await other.getByRole('button',{name:'Regional options'}).click();await expect(level).toHaveValue('regional');await expect(page.getByRole('link',{name:'European Union — Members of the European Parliament',exact:true})).toBeVisible();
 await country.selectOption('ph');await region.selectOption('other');await expect(other).toBeHidden();
 await country.selectOption('other');await expect(other).toBeHidden();await country.selectOption('gb');await expect(other).toBeHidden();
 await expect(page.locator('#quickMailto')).toHaveAttribute('href',mail);expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(before);expect(external).toEqual([]);
 const c=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});try{const p=await c.newPage();await p.goto('http://127.0.0.1:4173/find-representatives');await expect(p.locator('#quickOtherLevels')).toBeHidden();await p.locator('#advancedDirectory > summary').click();await expect(p.getByRole('link',{name:'Brazil — Chamber of Deputies',exact:true})).toBeVisible();await expect(p.locator('#quickMailto')).toBeVisible();}finally{await c.close()}
});

test('Regional directory routes including Malaysia use explicit regional choices with private exact links',async({page,context})=>{
 const cases=[
  ['ke','siaya','Kenya (Siaya County) · County Assembly directory','Kenya, Siaya County — County Assembly directory','https://siayaassembly.go.ke/leadership/mcas/','Siaya County only'],
  ['it','emilia-romagna','Italy (Emilia-Romagna) · Municipal websites','Italy, Emilia-Romagna — Municipal websites','https://mobilita.regione.emilia-romagna.it/enti-locali-in-emilia-romagna','Emilia-Romagna only'],
  ['no','telemark','Norway (Telemark) · Municipal websites','Norway, Telemark — Municipal websites','https://www.telemarkfylke.no/no/kunnskap-om-telemark/kart/kommuner/','Telemark only'],
  ['gr', 'thessaly', 'Greece (Thessaly) · Municipal websites', 'Greece, Thessaly — Municipal websites', 'https://www.thessaly.gov.gr/syndesmoi/4', 'Thessaly only'],
  ['at', 'tirol', 'Austria (Tyrol) · Municipal directory', 'Austria, Tyrol — Municipal directory', 'https://www.tirol.gv.at/gemeinden/', 'Tyrol only'],
  ['id', 'jambi', 'Indonesia (Jambi) · Regency and city websites', 'Indonesia, Jambi — Regency and city websites', 'https://jambiprov.go.id/index.php/website-kabupaten-kota', 'Jambi only'],
  ['my', 'penang', 'Malaysia (Penang) · Local authority websites', 'Malaysia, Penang — Local authority websites', 'https://www.penang.gov.my/index.php?Itemid=1769&id=35&lang=en&option=com_sppagebuilder&view=page', 'Penang only'],
  ['my', 'selangor', 'Malaysia (Selangor) · Council websites', 'Malaysia, Selangor — Council websites', 'https://www.mpsepang.gov.my/en/link/', 'Selangor only'],
  ['ar','buenos-aires','Argentina (Buenos Aires Province) · Municipal websites','Argentina, Buenos Aires Province — Municipal websites','https://www.gba.gob.ar/municipios/','not the autonomous City of Buenos Aires'],
  ['tt','trinidad','Trinidad · Municipal corporations','Trinidad — Municipal corporations','https://rdlg.gov.tt/municipal-corporations/','Trinidad only'],
  ['ng','anambra','Nigeria (Anambra) · Local government websites','Nigeria, Anambra — Local government websites','https://lg.an.gov.ng/','Anambra only'],
  ['ph','ilocos-sur','Philippines (Ilocos Sur) · Local government websites','Philippines, Ilocos Sur — Local government websites','https://region1.dilg.gov.ph/index.php/downloads/2-uncategorised/293-ilocos-sur-provincial-cities-and-municipalities-websites','Ilocos Sur only']
 ];
 const requests=[];await context.route('**/*',route=>{const r=route.request();if(new URL(r.url()).hostname!=='127.0.0.1'){requests.push({url:r.url(),method:r.method(),body:r.postData(),referrer:r.headers().referer});return route.fulfill({status:200,body:'Synthetic regional directory'});}return route.continue()});
 for(const [code,area,quick,advanced,url,scope] of cases){
  await page.setViewportSize({width:320,height:667});await page.goto('/find-representatives');
  const before=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);await page.selectOption('#finderCountry',code);
  const region=page.locator('#finderRegion'),rows=page.locator('#quickLocalRoutes li:visible');await expect(region).toBeVisible();await expect(rows).toHaveCount(0);
  await region.selectOption('other');await expect(rows).toHaveCount(0);await expect(page.locator('#quickLookupFallback')).toBeVisible();
  await region.selectOption(area);await expect(rows).toHaveCount(1);await expect(rows).toContainText(scope);if(code==='gr'){await expect(region.locator('option')).toHaveCount(3);await expect(rows).toContainText('legacy HTTP');}if(code==='at'){await expect(region.locator('option')).toHaveCount(3);await expect(rows).toContainText('Tyrol only');}if(code==='id'){await expect(rows).toContainText('Not a village or exact address lookup');await expect(region.locator('option')).toHaveCount(3);}if(code==='my'){await expect(rows).toContainText('not a list of elected representatives');await expect(region.locator('option')).toHaveCount(4);}const link=rows.getByRole('link',{name:quick,exact:true});await expect(link).toHaveAttribute('href',url);await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
  await page.locator('#advancedDirectory > summary').click();await page.selectOption('#finderLevel','local');const mirror=page.locator('#directoryList').getByRole('link',{name:advanced,exact:true});await expect(mirror).toBeVisible();await expect(mirror).toHaveAttribute('href',url);
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(before);await link.click();await expect(page.locator('body')).toHaveText('Synthetic regional directory');
 }
 expect(requests).toEqual(cases.map(r=>({url:r[4],method:'GET',body:null,referrer:undefined})));
});

test('Norway national directory is clearly scoped and opens privately after a local area miss',async({page,context,browser})=>{
 const url='https://www.stortinget.no/en/In-English/Stottemeny/contact1/';
 const external=[];await context.route('**/*',route=>{const r=route.request();if(new URL(r.url()).hostname!=='127.0.0.1'){external.push({url:r.url(),method:r.method(),body:r.postData(),referrer:r.headers().referer});return route.fulfill({status:200,body:'Synthetic parliament directory'});}return route.continue()});
 await page.setViewportSize({width:320,height:667});await page.goto('/find-representatives');
 const before=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
 await page.selectOption('#finderCountry','no');
 await expect(page.locator('#quickLocalRoutes li:visible')).toHaveCount(0);
 await expect(page.locator('#finderRegion')).toBeVisible();await expect(page.locator('#quickLookupFallback')).toBeHidden();
 await page.selectOption('#finderRegion','other');await expect(page.locator('#quickLookupFallback')).toBeVisible();
 const other=page.locator('#quickOtherLevels');await expect(other).toBeVisible();await expect(other.getByRole('button')).toHaveCount(1);
 const national=other.getByRole('button',{name:'National options'});await national.focus();await page.keyboard.press('Enter');
 await expect(page.locator('#finderLevel')).toHaveValue('national');await expect(page.locator('#finderLevel')).toBeFocused();
 const link=page.getByRole('link',{name:'Norway — Storting contact and member directory',exact:true});await expect(link).toBeVisible();await expect(link).toHaveAttribute('href',url);await expect(link).toHaveAttribute('referrerpolicy','no-referrer');await expect(link.locator('..')).toContainText('National parliament only');await expect(link.locator('..')).toContainText('public record');await expect(link.locator('..')).toContainText('Do not send sensitive personal information');
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(before);expect(external).toEqual([]);
 await link.click();await expect(page.locator('body')).toHaveText('Synthetic parliament directory');expect(external).toEqual([{url,method:'GET',body:null,referrer:undefined}]);
 const c=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});try{const p=await c.newPage();await p.goto('http://127.0.0.1:4173/find-representatives');await p.locator('#advancedDirectory > summary').click();await expect(p.getByRole('link',{name:'Norway — Storting contact and member directory',exact:true})).toBeVisible();}finally{await c.close()}
});

test('unenhanced directory stays in country-selector order and users can skip directly to email',async({browser})=>{
 for(const enabled of [false,true]){
  const context=await browser.newContext({javaScriptEnabled:enabled,viewport:{width:320,height:667}});
  try{
   const p=await context.newPage();
   if(enabled)await context.route('**/assets/local-leader-lookup-v7.js',route=>route.abort());
   await p.goto('http://127.0.0.1:4173/find-representatives');
   const rows=p.locator('#quickLocalRoutes li');
   await expect(rows).toHaveCount(71);
   const order=await p.locator('#finderCountry option').evaluateAll(nodes=>nodes.map(n=>n.value));
   const codes=await rows.evaluateAll(nodes=>nodes.map(n=>n.dataset.quickCountry));
   expect(codes.map(c=>order.indexOf(c))).toEqual(codes.map(c=>order.indexOf(c)).sort((a,b)=>a-b));
   await expect(p.locator('#quickLookupStatus')).toContainText('country order');
   const skip=p.getByRole('link',{name:'Already have a contact? Skip to email.'});
   await expect(skip).toBeVisible();await skip.focus();await p.keyboard.press('Enter');
   await expect(p).toHaveURL(/#quickEmailTitle$/);await expect(p.locator('#quickEmailTitle')).toBeFocused();
   await expect(p.locator('#quickMailto')).toBeVisible();
   expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  }finally{await context.close()}
 }
});

test('every listed country and region resolves only its own routes without transmitting choices',async({page,context})=>{
 const requests=[];
 await context.route('**/*',route=>{const r=route.request();if(new URL(r.url()).hostname!=='127.0.0.1'){requests.push(r.url());return route.fulfill({status:200,body:'Synthetic external directory'});}return route.continue()});
 await page.goto('/find-representatives');
 const before=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
 const country=page.locator('#finderCountry'), region=page.locator('#finderRegion'), visible=page.locator('#quickLocalRoutes li:visible'), fallback=page.locator('#quickLookupFallback');
 const all=await page.locator('#quickLocalRoutes li').evaluateAll(rows=>rows.map(r=>({country:r.dataset.quickCountry,region:r.dataset.quickRegion||'',label:r.dataset.regionLabel||'',url:r.querySelector('a').href,referrer:r.querySelector('a').referrerPolicy})));
 const codes=await country.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value).filter(Boolean));
 expect(new Set(codes).size).toBe(codes.length);
 expect(all.every(r=>codes.includes(r.country)&&r.referrer==='no-referrer'&&new URL(r.url).protocol==='https:')).toBe(true);
 const urls=()=>visible.evaluateAll(rows=>rows.map(r=>r.querySelector('a').href).sort());
 const levels=await page.locator('#directoryList li[data-directory]').evaluateAll(rows=>rows.map(r=>({countries:r.dataset.countries.split(' '),levels:r.dataset.levels.split(' ')})));
 for(const code of codes){
  await country.selectOption(code);
  const entries=all.filter(r=>r.country===code);
  if(entries.some(r=>r.region)){
   expect(entries.every(r=>Boolean(r.region)===Boolean(r.label))).toBe(true);
   const broad=entries.filter(r=>!r.region);
   await expect(region).toBeVisible();await expect(region).toHaveValue('');
   await expect(visible).toHaveCount(broad.length);await expect(fallback).toBeHidden();
   const expectedRegions=[...new Set(entries.map(r=>r.region))].filter(Boolean);
   const choices=await region.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value));
   expect(choices.filter(v=>v&&v!=='other').sort()).toEqual(expectedRegions.sort());
   expect(choices).toContain('other');
   for(const name of expectedRegions){
    await region.selectOption(name);
    expect(await urls()).toEqual(entries.filter(r=>!r.region||r.region===name).map(r=>r.url).sort());await expect(fallback).toBeHidden();
   }
   await region.selectOption('other');await expect(visible).toHaveCount(broad.length);
   if(broad.length)await expect(fallback).toBeHidden();else await expect(fallback).toBeVisible();
  }else{
   await expect(region).toBeHidden();expect(await urls()).toEqual(entries.map(r=>r.url).sort());
   if(entries.length)await expect(fallback).toBeHidden();else await expect(fallback).toBeVisible();
  }
  if(await fallback.isVisible()){
   const actual=await page.locator('#quickOtherLevels button:visible').evaluateAll(nodes=>nodes.map(n=>n.dataset.quickLevel).sort());
   const expected=['national','regional','state'].filter(level=>levels.some(row=>row.countries.includes(code)&&row.levels.includes(level))).sort();
   expect(actual).toEqual(expected);
  }else await expect(page.locator('#quickOtherLevels')).toBeHidden();
 }
 await country.selectOption('');await expect(visible).toHaveCount(0);await expect(region).toBeHidden();await expect(fallback).toBeHidden();
 expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(before);expect(requests).toEqual([]);
});

test('missing-area guidance offers a private keyboard jump to the public-source suggestion policy',async({page,context,browser})=>{
 const url='https://github.com/colinatwood/onetomorrow.today/issues/new?template=directory-suggestion.yml';
 const external=[];await context.route('**/*',route=>{const r=route.request();if(new URL(r.url()).hostname!=='127.0.0.1'){external.push({url:r.url(),method:r.method(),body:r.postData(),referrer:r.headers().referer});return route.fulfill({status:200,body:'Synthetic external suggestion'});}return route.continue()});
 await page.setViewportSize({width:320,height:667});await page.goto('/find-representatives');
 const before=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
 const jump=page.getByRole('link',{name:'Found a public directory? Help us add it.'});
 await expect(jump).toBeHidden();await page.selectOption('#finderCountry','no');await page.selectOption('#finderRegion','telemark');await expect(jump).toBeHidden();
 await page.selectOption('#finderRegion','other');await expect(jump).toBeVisible();
 await expect(page.locator('#quickLookupFallback')).toContainText('responsible elected office');
 await jump.focus();await page.keyboard.press('Enter');await expect(page).toHaveURL(/#missingContactHelp$/);
 const help=page.locator('#missingContactHelp');await expect(help).toBeFocused();await expect(help).toContainText('User identified · not verified');await expect(help).toContainText('GitHub issue and account name are public');await expect(help).toContainText('never add your street address, personal email, private lookup results or draft');
 await page.keyboard.press('Tab');const submit=page.getByRole('link',{name:'Suggest a missing contact',exact:true});await expect(submit).toBeFocused();await expect(submit).toHaveAttribute('aria-describedby','missingContactHelp');await expect(submit).toHaveAttribute('href',url);await expect(submit).toHaveAttribute('referrerpolicy','no-referrer');
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(before);expect(external).toEqual([]);
 await page.keyboard.press('Enter');await expect(page.locator('body')).toHaveText('Synthetic external suggestion');expect(external).toEqual([{url,method:'GET',body:null,referrer:undefined}]);
 const c=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});try{const p=await c.newPage();await p.goto('http://127.0.0.1:4173/find-representatives#missingContactHelp');await expect(p.locator('#missingContactHelp')).toBeVisible();await expect(p.getByRole('link',{name:'Suggest a missing contact',exact:true})).toHaveAttribute('href',url);}finally{await c.close()}
});

test('advanced local directories follow selected regions and do not misrepresent unlisted areas',async({page,context,browser})=>{
 const external=[];await context.route('**/*',route=>{const r=route.request();if(new URL(r.url()).hostname!=='127.0.0.1'){external.push(r.url());return route.fulfill({status:200,body:'Synthetic external page'});}return route.continue()});
 await page.setViewportSize({width:320,height:667});await page.goto('/find-representatives');
 const before=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
 const country=page.locator('#finderCountry'),area=page.locator('#finderRegion'),level=page.locator('#finderLevel'),rows=page.locator('#directoryList li:visible');
 await country.selectOption('ca');await page.locator('#advancedDirectory > summary').click();await level.selectOption('local');await expect(rows).toHaveCount(9);
 await area.selectOption('ns');await expect(rows).toHaveCount(1);await expect(rows).toContainText('Nova Scotia only');await expect(page.locator('#finderAdvice')).toContainText('narrowed to your area');
 await area.selectOption('ab');await expect(rows).toHaveCount(2);await expect(rows.first()).toContainText('Alberta only');await expect(rows.last()).toContainText('partial rural coverage');
 await area.selectOption('other');await expect(rows).toHaveCount(0);await expect(page.locator('#finderAdvice')).toContainText('No directory is listed');
 await expect(page.locator('#finderOtherLevels')).toBeVisible();await expect(page.locator('#finderTry-national')).toBeVisible();
 await page.locator('#finderTry-national').click();await expect(level).toHaveValue('national');await expect(rows).not.toHaveCount(0);
 await level.selectOption('local');await expect(rows).toHaveCount(0);
 await country.selectOption('no');await expect(area).toHaveValue('');await expect(rows).toHaveCount(1);
 await area.selectOption('other');await expect(rows).toHaveCount(0);
 await area.selectOption('telemark');await expect(rows).toHaveCount(1);await expect(rows).toContainText('Telemark only');
 await country.selectOption('it');await expect(area).toHaveValue('');await expect(rows).toHaveCount(1);
 await area.selectOption('other');await expect(rows).toHaveCount(0);
 await area.selectOption('emilia-romagna');await expect(rows).toHaveCount(1);await expect(rows).toContainText('Emilia-Romagna only');
 await country.selectOption('us');await expect(area).toBeHidden();await expect(rows).not.toHaveCount(0);
 const change=page.getByRole('link',{name:'Change country or area.'});await change.focus();await page.keyboard.press('Enter');await expect(country).toBeFocused();
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(before);expect(external).toEqual([]);
 const c=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});try{const p=await c.newPage();await p.goto('http://127.0.0.1:4173/find-representatives');await p.locator('#advancedDirectory > summary').click();await expect(p.locator('#directoryList li[data-directory]:visible')).toHaveCount(103);}finally{await c.close()}
});

test('every listed country and area has consistent local routes, missing-area guidance and private selection',async({page,context})=>{
 test.setTimeout(90000);
 const external=[];
 await context.route('**/*',route=>{
  const req=route.request();
  if(new URL(req.url()).hostname!=='127.0.0.1'){
   external.push({url:req.url(),method:req.method(),body:req.postData()});
   return route.abort();
  }
  return route.continue();
 });
 await page.setViewportSize({width:320,height:667});await page.goto('/find-representatives');
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');
 await page.waitForLoadState('networkidle');
 const selectionRequests=[];context.on('request',request=>selectionRequests.push({url:request.url(),method:request.method(),body:request.postData()}));
 const initialURL=page.url(),initialCookies=await context.cookies();
 const country=page.locator('#finderCountry'),area=page.locator('#finderRegion'),level=page.locator('#finderLevel'),
  quick=page.locator('#quickLocalRoutes li:visible'),advanced=page.locator('#directoryList li:visible'),fallback=page.locator('#quickLookupFallback');
 const original=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
 const codes=await country.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value).filter(Boolean));
 const routes=await page.locator('#quickLocalRoutes li').evaluateAll(rows=>rows.map(r=>({country:r.dataset.quickCountry,area:r.dataset.quickRegion||'',label:r.dataset.regionLabel||'',url:r.querySelector('a').href})));
 const mirrors=await page.locator('#directoryList li[data-directory]').evaluateAll(rows=>rows.filter(r=>r.dataset.levels.split(' ').includes('local')).map(r=>({countries:r.dataset.countries.split(' '),url:r.querySelector('a').href})));
 expect(new Set(codes).size).toBe(codes.length);
 expect(routes.every(r=>codes.includes(r.country))).toBe(true);
 await page.locator('#advancedDirectory > summary').click();await level.selectOption('local');
 for(const code of codes){
  const listed=routes.filter(r=>r.country===code);
  const regional=listed.some(r=>r.area);
  expect(listed.every(r=>Boolean(r.area)===Boolean(r.label))).toBe(true);
  await country.selectOption(code);
  const localMirrors=mirrors.filter(r=>r.countries.includes(code));
  const expectedAreas=[...new Set(listed.map(r=>r.area))].filter(Boolean);
  const choices=regional?['',...expectedAreas,'other']:[''];
  if(regional){
   await expect(area).toBeVisible();await expect(area).toBeEnabled();await expect(area).toHaveValue('');
   expect(new Set(await area.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value)))).toEqual(new Set(choices));
  }else await expect(area).toBeHidden();
  for(const choice of choices){
   if(regional)await area.selectOption(choice);
   const expected=regional?listed.filter(r=>!r.area||r.area===choice):listed;
   await expect(quick).toHaveCount(expected.length);
   expect(await quick.locator('a').evaluateAll(links=>links.map(a=>a.href))).toEqual(expected.map(r=>r.url));
   const expectedAdvanced=localMirrors.filter(m=>!regional||!choice||!listed.some(r=>r.url===m.url&&r.area)||listed.some(r=>r.url===m.url&&r.area===choice));
   await expect(advanced).toHaveCount(expectedAdvanced.length);
   expect(await advanced.evaluateAll(rows=>rows.map(r=>r.querySelector('a').href))).toEqual(expectedAdvanced.map(r=>r.url));
   if(!expected.length&&(!regional||choice))await expect(fallback).toBeVisible();
   else await expect(fallback).toBeHidden();
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 }
 await country.selectOption('');await expect(area).toBeHidden();await expect(quick).toHaveCount(0);await expect(fallback).toBeHidden();
 expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(original);
 expect(external).toEqual([]);expect(selectionRequests).toEqual([]);
 expect(await context.cookies()).toEqual(initialCookies);expect(page.url()).toBe(initialURL);
});

test('Malta official council website directory is a local starting point, not a personal match',async({page})=>{
 await page.setViewportSize({width:320,height:667});await page.goto('/find-representatives');
 await page.locator('#finderCountry').selectOption('mt');
 const row=page.locator('#quickLocalRoutes li[data-quick-country="mt"]');
 await expect(row).toBeVisible();await expect(row.locator('a')).toHaveAttribute('href','https://divizjonitalgvernlokali.gov.mt/gvern-lokali/kunsilli-lokali-u-regjonali/');
 await expect(row.locator('a')).toHaveAttribute('referrerpolicy','no-referrer');
 await expect(row).toContainText('does not match a street address or verify current officeholders');
 await expect(page.locator('#finderRegionField')).toBeHidden();
});

test('returning from an official directory keeps the private email and contact-form options available',async({browser})=>{
 for(const viewport of [{width:320,height:568},{width:375,height:667}]){
  const context=await browser.newContext({viewport});const hits=[];
  await context.route('**/*',route=>{
   const request=route.request();
   if(new URL(request.url()).hostname==='127.0.0.1')return route.continue();
   hits.push({url:request.url(),method:request.method(),body:request.postData(),referrer:request.headers().referer||null});
   return route.fulfill({status:200,body:'Synthetic official directory'});
  });
  try{
   const page=await context.newPage();
   await page.goto('http://127.0.0.1:4173/find-representatives');
   const saved=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
   const cookies=await context.cookies();
   await page.locator('#finderCountry').selectOption('ca');await page.locator('#finderRegion').selectOption('ab');
   await page.locator('#quickLocalRoutes li:visible a').first().click();
   await expect(page.locator('body')).toHaveText('Synthetic official directory');
   await page.goBack();await expect(page.locator('#finderCountry')).toBeEnabled();
   // Browser history may reset the dynamic area selector. Never persist it for convenience,
   // and never require the visitor to reselect the area to open or copy the generic draft.
   await expect(page.locator('#quickMailto')).toBeVisible();
   await expect(page.locator('#quickMailto')).toHaveAttribute('href',/^mailto:\?subject=/);
   await expect(page.locator('.quick-email')).toContainText('No public email? Use the office’s contact form');
   await page.locator('#quickDraftText summary').focus();await page.keyboard.press('Enter');
   await expect(page.locator('#quickDraftText')).toHaveAttribute('open','');
   await expect(page.locator('#quickDraftText')).toContainText('external sites have');
   expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(saved);
   expect(await context.cookies()).toEqual(cookies);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
   expect(hits).toEqual([{url:'https://www.abmunis.ca/membership/regular-members',method:'GET',body:null,referrer:null}]);
  }finally{await context.close()}
 }
});

test('mixed broad and regional source coverage only shows scoped quick links for the explicitly chosen area',async({page,context})=>{
 const external=[];
 await context.route('**/*',route=>{
  const r=route.request();if(new URL(r.url()).hostname!=='127.0.0.1'){external.push(r.url());return route.abort()}return route.continue()
 });
 // Synthetic fixture only: model a future country with both a broad directory
 // and two more specific sources. Never publish fictitious government links.
 await page.route('**/find-representatives',async route=>{
  const response=await route.fetch();let html=await response.text();
  const quick=['north','south'].map(area=>'<li data-quick-country="gb" data-quick-region="synthetic-'+area+'" data-region-label="Synthetic '+area+'"><a href="https://example.invalid/'+area+'" referrerpolicy="no-referrer">Synthetic '+area+'</a><span>Area only</span></li>').join('');
  const advanced=['north','south'].map(area=>'<li data-directory data-countries="gb" data-levels="local"><a href="https://example.invalid/'+area+'" referrerpolicy="no-referrer">Synthetic '+area+'</a></li>').join('');
  html=html.replace(/(<ul id="quickLocalRoutes"[^>]*>)/,'$1'+quick).replace(/(<ul id="directoryList"[^>]*>)/,'$1'+advanced);
  await route.fulfill({response,body:html});
 });
 await page.setViewportSize({width:320,height:667});await page.goto('/find-representatives');
 const before=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
 const area=page.locator('#finderRegion'),quick=page.locator('#quickLocalRoutes li:visible');
 const broad='https://www.gov.uk/find-your-local-councillors';
 const urls=()=>quick.locator('a').evaluateAll(nodes=>nodes.map(a=>a.href).sort());
 await page.selectOption('#finderCountry','gb');
 await expect(area).toBeVisible();await expect(area).toHaveValue('');
 expect(await urls()).toEqual([broad]);await expect(page.locator('#quickLookupStatus')).toBeVisible();await expect(page.locator('#quickLookupStatus')).toContainText('Choose your area');
 await page.selectOption('#finderRegion','synthetic-north');expect(await urls()).toEqual(['https://example.invalid/north',broad].sort());
 await page.locator('#advancedDirectory > summary').click();await page.selectOption('#finderLevel','local');
 await expect(page.locator('#directoryList li:visible').filter({hasText:'Synthetic north'})).toHaveCount(1);
 await expect(page.locator('#directoryList li:visible').filter({hasText:'Synthetic south'})).toHaveCount(0);
 await page.selectOption('#finderRegion','other');expect(await urls()).toEqual([broad]);
 await expect(page.locator('#quickLookupFallback')).toBeHidden();
 await expect(page.locator('#quickLookupStatus')).toContainText('No area-specific starting point');
 await expect(page.locator('#directoryList li:visible').filter({hasText:/Synthetic/})).toHaveCount(0);
 await page.selectOption('#finderRegion','synthetic-south');expect(await urls()).toEqual(['https://example.invalid/south',broad].sort());
 await page.selectOption('#finderCountry','ca');await expect(area).toHaveValue('');await expect(quick).toHaveCount(0);
 await page.selectOption('#finderCountry','gb');await expect(area).toHaveValue('');expect(await urls()).toEqual([broad]);
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(before);expect(external).toEqual([]);
});

test('missing local alternatives remain private and usable when the optional composer is blocked',async({page,context})=>{
 const external=[];
 await context.route('**/*',route=>{
  const r=route.request();
  if(new URL(r.url()).hostname!=='127.0.0.1'){
   external.push({url:r.url(),method:r.method(),body:r.postData(),referrer:r.headers().referer||null});
   return route.fulfill({status:200,body:'Synthetic official alternative'});
  }
  return route.continue();
 });
 await page.route('**/assets/representative-composer-v16.js',route=>route.abort());
 await page.setViewportSize({width:320,height:667});
 await page.goto('/find-representatives');await page.waitForLoadState('networkidle');
 const country=page.locator('#finderCountry'),region=page.locator('#finderRegion'),other=page.locator('#quickOtherLevels');
 const before=await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)]);
 const cookies=await context.cookies(),url=page.url(),draft=await page.locator('#quickMailto').getAttribute('href');
 const requests=[];context.on('request',r=>requests.push(r.url()));
 await expect(country).toBeEnabled();await expect(page.locator('#finderLevel')).toBeDisabled();
 await country.selectOption('br');await region.selectOption('other');
 await expect(page.locator('#quickLookupFallback')).toBeVisible();await expect(other).toBeVisible();
 const national=other.getByRole('button',{name:'National options'});await expect(national).toBeVisible();
 await national.focus();await page.keyboard.press('Enter');
 const results=page.locator('#quickOtherLevelResults');
 await expect(results).toBeVisible();await expect(results.locator('p')).toBeFocused();
 const link=results.getByRole('link',{name:'Brazil — Chamber of Deputies',exact:true});
 const href='https://www.camara.leg.br/deputados/quem-sao';
 await expect(page.locator('#directoryList li[data-countries="br"][data-levels="national"] a').first()).toHaveAttribute('href',href);
 await expect(link).toHaveAttribute('href',href);await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
 await expect(results).toContainText('not substitutes for a local representative');
 await expect(page.locator('#advancedDirectory')).not.toHaveAttribute('open','');
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 await country.selectOption('bg');await expect(results).toBeHidden();
 const regional=other.getByRole('button',{name:'Regional options'});await expect(regional).toBeVisible();await regional.click();
 await expect(results.getByRole('link',{name:'European Union — Members of the European Parliament',exact:true})).toBeVisible();
 await expect(results.getByText('Brazil — Chamber of Deputies',{exact:true})).toHaveCount(0);
 await country.selectOption('other');await expect(other).toBeHidden();await expect(results).toBeHidden();
 await country.selectOption('br');await region.selectOption('pr');await expect(other).toBeHidden();
 await region.selectOption('other');await national.click();await expect(link).toBeVisible();
 await expect(page.locator('#quickMailto')).toHaveAttribute('href',draft);
 expect(await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)])).toEqual(before);
 expect(await context.cookies()).toEqual(cookies);expect(page.url()).toBe(url);
 expect(requests).toEqual([]);expect(external).toEqual([]);
 await link.click();await expect(page.locator('body')).toHaveText('Synthetic official alternative');
 expect(external).toEqual([{url:href,method:'GET',body:null,referrer:null}]);
});

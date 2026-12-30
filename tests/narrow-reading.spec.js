const {test,expect}=require('@playwright/test');
const pages=require('../tools/public-files.json').filter(n=>n.endsWith('.html')).map(n=>n==='index.html'?'/':n==='404.html'?'/404.html':'/'+n.slice(0,-5));

test('public reading links and controls fit at 320px with standard and larger text',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:320,height:568});
 for(const route of pages){
  await page.goto(route);
  await page.evaluate(()=>document.fonts.ready);
  for(const larger of [false,true]){
   const enabled=await page.locator('body').evaluate(el=>el.classList.contains('large-text'));
   if(enabled!==larger){
    await page.locator('.header-options summary').click();
    await page.locator('[data-toggle="large-text"]').click();
    await page.keyboard.press('Escape');
   }
   await expect(page.locator('body')).toHaveClass(larger?/large-text/:/^(?!.*\blarge-text\b).*$/);
   const clipped=await page.locator('main :is(a,button,input,textarea,select,h1,h2,h3)').evaluateAll(elements=>
    elements.filter(e=>!e.closest('.revision-table,.mission-graphic-frame')).flatMap(e=>{
     // Use line boxes rather than the document scroll width: overflow-x:hidden
     // can mask a clipped inline link. Allow one pixel for rounding.
     return [...e.getClientRects()].filter(r=>r.width>0&&(r.left<-1||r.right>innerWidth+1)).map(()=>e.textContent.trim().slice(0,100));
    }));
   expect(clipped,route+' larger text: '+larger).toEqual([]);
  }
 }
});

test('policy source links retain the exact destination with readable descriptive text',async({page})=>{
 for(const route of ['/accessibility','/terms']){
  await page.goto(route);
  const source=page.getByRole('link',{name:'the OneTomorrow GitHub repository',exact:true});
  await expect(source).toHaveAttribute('href','https://github.com/colinatwood/onetomorrow.today');
 }
});

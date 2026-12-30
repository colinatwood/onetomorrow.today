const {test,expect}=require('@playwright/test');
const pages=require('../tools/public-files.json').filter(n=>n.endsWith('.html')).map(n=>n==='index.html'?'/':n==='404.html'?'/404.html':'/'+n.slice(0,-5));

async function clippedText(page){
 return page.evaluate(()=>{
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  const clipped=[];
  for(let node=walker.nextNode();node;node=walker.nextNode()){
   const e=node.parentElement;
   if(!e||!node.textContent.trim()||e.closest('script,style,svg,.sr-only,.skip-link,.header-action-label,.revision-table,.mission-graphic-frame,[hidden]'))continue;
   if(e.closest('details:not([open])')&&!e.closest('summary'))continue;
   if(!e.getClientRects().length||getComputedStyle(e).visibility==='hidden')continue;
   const range=document.createRange();range.selectNodeContents(node);
   if([...range.getClientRects()].some(r=>r.width>0&&(r.left< -1||r.right>innerWidth+1)))clipped.push(node.textContent.trim().slice(0,80));
  }
  return clipped;
 });
}
test('200% root text-size stress test keeps visible text and controls inside narrow pages',async({page})=>{
 test.setTimeout(90000);
 for(const route of pages){
  await page.goto(route);
  await page.evaluate(()=>document.fonts.ready);
  // Independent root text increase, not CSS page zoom or certification.
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  for(const width of [320,375]){
   await page.setViewportSize({width,height:568});
   expect(await clippedText(page),route+' '+width+'px').toEqual([]);
   const clipped=await page.locator('main :is(a,button,input,textarea,select,h1,h2,h3)').evaluateAll(elements=>
    elements.filter(e=>!e.closest('.revision-table,.mission-graphic-frame,details:not([open])')).flatMap(e=>[...e.getClientRects()].filter(r=>r.width>0&&(r.left<-1||r.right>innerWidth+1)).map(()=>e.textContent.trim().slice(0,80))));
   expect(clipped,route+' '+width+'px controls').toEqual([]);
  }
 }
});

test('resized English header keeps complete words, menu controls and focus available',async({page})=>{
 await page.setViewportSize({width:320,height:568});
 for(const route of ['/','/today','/topics']){
  await page.goto(route);
  await page.evaluate(()=>document.fonts.ready);
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  const skip=page.locator(".skip-link");
  expect(await skip.evaluate(e=>getComputedStyle(e).clipPath)).toBe("inset(50%)");
  await skip.focus();
  const skipBox=await skip.boundingBox();
  expect(skipBox.x+skipBox.width,route+" focused skip link").toBeLessThanOrEqual(321);
  // All four labels remain whole rather than breaking midword.
  for(const el of await page.locator('.site-header .brand,.site-header .site-nav a').all()){
   const lines=await el.evaluate(e=>{
    const n=[...e.childNodes].find(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim());
    if(!n)return 0;const r=document.createRange();r.selectNodeContents(n);return r.getClientRects().length;
   });
   expect(lines,route).toBe(1);
  }
  const summary=page.locator('.header-options summary');
  await summary.focus();await page.keyboard.press('Enter');
  await expect(page.locator('.header-options')).toHaveAttribute('open','');
  expect(await clippedText(page),route+' opened menu').toEqual([]);
  for(const el of await page.locator('.header-options-content :is(a,select,button)').all()){
   const box=await el.boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(321);
  }
  await page.locator('[data-toggle="large-text"]').focus();
  await page.keyboard.press('Escape');
  await expect(summary).toBeFocused();
 }
});

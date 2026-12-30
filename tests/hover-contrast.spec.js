const {test,expect}=require('@playwright/test');
const AxeBuilder=require('@axe-core/playwright').default;
const linear=c=>{const x=c/255;return x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4)};
const luminance=rgb=>.2126*linear(rgb[0])+.7152*linear(rgb[1])+.0722*linear(rgb[2]);
async function hoveredContrast(control,label){
 let colors;
 await expect.poll(async()=>{
  await control.hover();
  colors=await control.evaluate(el=>{
   const style=getComputedStyle(el);
   return {foreground:style.color,background:style.backgroundColor,underline:style.textDecorationLine,pressed:el.getAttribute('aria-pressed'),hovered:el.matches(':hover')};
  });
  return colors.hovered;
 },{message:label+' actual hover'}).toBe(true);
 const rgb=value=>value.match(/[\d.]+/g).map(Number);
 const fg=rgb(colors.foreground),bg=rgb(colors.background);
 expect(colors.hovered,label).toBe(true);
 expect(bg.length===3||bg[3]===1,label+' opaque background').toBe(true);
 const a=luminance(fg),b=luminance(bg);
 expect((Math.max(a,b)+.05)/(Math.min(a,b)+.05),label+' contrast').toBeGreaterThanOrEqual(4.5);
 if(colors.pressed!==null)expect(colors.underline.includes('underline'),label+' selection cue').toBe(colors.pressed==='true');
}
test('header hover contrast is readable on core and reference pages in both display palettes',async({page})=>{
 test.setTimeout(90000);
 for(const route of ['/','/today']){
  for(const width of [320,1280]){
   await page.setViewportSize({width,height:844});
   await page.goto(route);
   const options=page.locator('.header-options');
   const share=page.locator('.share-button');
   await hoveredContrast(share,route+' share '+width);
   await options.locator('summary').click();
   for(const high of [false,true]){
    const highControl=options.locator('[data-toggle="high-contrast"]');
    if((await highControl.getAttribute('aria-pressed')==='true')!==high)await highControl.click();
    for(const name of ['large-text','high-contrast','reduced-motion']){
     const c=options.locator('[data-toggle="'+name+'"]');
     await hoveredContrast(c,route+' '+high+' '+name+' initial');
     await c.click();
     await hoveredContrast(c,route+' '+high+' '+name+' toggled');
     await c.click();
    }
   }
   await page.keyboard.press('Escape');
  }
 }
});
test('explicit Arabic reduced-motion hover reproducer passes axe, also after selected state',async({page})=>{
 await page.setViewportSize({width:320,height:667});
 await page.goto('/');
 await page.locator('.header-options summary').click();
 await page.locator('[data-toggle="large-text"]').click();
 await page.selectOption('#languageSelect','ar');
 const c=page.locator('[data-toggle="reduced-motion"]');
 for(const selected of [false,true]){
  if((await c.getAttribute('aria-pressed')==='true')!==selected)await c.click();
  await hoveredContrast(c,'Arabic reduced-motion '+selected);
  const results=await new AxeBuilder({page}).include('.header-options').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
  expect(results.violations.filter(v=>['serious','critical'].includes(v.impact))).toEqual([]);
 }
});
test('topic hover remains distinguishable, and forced colors retain system control',async({page})=>{
 await page.setViewportSize({width:375,height:844});await page.goto('/topics');
 for(const filter of ['all','today']){
  const c=page.locator('[data-topic-filter="'+filter+'"]');await c.hover();
  const r=await new AxeBuilder({page}).include('.topic-filter').withRules(['color-contrast']).analyze();
  expect(r.violations).toEqual([]);
 }
 await page.emulateMedia({forcedColors:'active',colorScheme:'dark'});
 await page.goto('/');await page.locator('.header-options summary').click();
 const c=page.locator('[data-toggle="reduced-motion"]');await c.hover();
 expect(await c.evaluate(el=>getComputedStyle(el).forcedColorAdjust)).toBe('auto');
 await c.click();await expect(c).toHaveAttribute('aria-pressed','true');
 expect(await c.evaluate(el=>getComputedStyle(el).textDecorationLine)).toContain('underline');
});

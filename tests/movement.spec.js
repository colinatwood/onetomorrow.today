const { test, expect } = require("@playwright/test");
for(const route of ["/","/start-here","/direction"]){
  test(route+" supports mobile reading in all languages", async ({page}) => {
    await page.goto(route);
    await page.locator(".header-options summary").click();
    await page.locator('[data-toggle="large-text"]').click();
    await page.locator('[data-toggle="high-contrast"]').click();
    for(const width of [320,390,1024]){
      await page.setViewportSize({width,height:820});
      for(const lang of ["en","id","es","de","fr","pt","zh-CN","hi","sw","ar","bn","ur","ru","ja","pcm","ar-EG","mr","vi","te","ha"]){
        await page.selectOption("#languageSelect",lang);
        await expect(page.locator("html")).toHaveAttribute("lang",lang);
        await expect(page.locator("html")).toHaveAttribute("dir",["ar","ar-EG","ur"].includes(lang)?"rtl":"ltr");
        expect(await page.evaluate(()=>document.documentElement.scrollWidth),lang+" "+width).toBeLessThanOrEqual(width);
      }
    }
  });
}
test("skip link and role choices are keyboard accessible",async ({page})=>{
  await page.goto("/start-here");
  await page.keyboard.press("Tab");
  await expect(page.locator(".skip-link")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
  await expect(page.locator("#choices details")).toHaveCount(5);
  await page.locator("#choices summary").first().focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#choices details p").first()).toBeVisible();
});
test("copy only on request, without sending or persisting the draft",async ({page,context})=>{
  await context.grantPermissions(["clipboard-read","clipboard-write"]);
  await page.goto("/start-here?ref=test");
  await page.locator(".header-options summary").click();
  const requests=[];
  page.on("request",r=>requests.push(r.url()+" "+r.postData()));
  await page.fill("#note","private-test-draft");
  await expect(page.locator(".header-options")).not.toHaveAttribute("open", "");
  await page.locator(".header-options summary").click();
  await page.selectOption("#languageSelect","es");
  await page.click("#copyNote");
  await expect(page.locator("#result")).toHaveText("Copiado");
  expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe("private-test-draft\nhttps://onetomorrow.today/");
  expect(requests.join(" ")).not.toContain("private-test-draft");
  expect(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))).not.toContain("private-test-draft");
});

test("partial language identifies English fallbacks and preserves an edited invitation",async ({page})=>{
  await page.goto("/");
  await page.locator(".header-options summary").click();
  await page.selectOption("#languageSelect","pcm");
  await expect(page.locator("#partial-language-notice")).toBeVisible();
  await expect(page.locator("#partial-language-notice")).toHaveAttribute("lang","pcm");
  await expect(page.locator("#partial-language-notice")).toHaveAttribute("dir","ltr");
  await expect(page.locator('[data-copy="5"]')).toHaveAttribute("lang","pcm");
  await expect(page.locator('[data-copy="8"]')).toHaveAttribute("lang","pcm");
  await expect(page.locator("#why-more").locator("..")).toHaveAttribute("lang","en");
  await expect(page.locator("#why-more").locator("..")).toHaveAttribute("dir","ltr");
  await page.goto("/direction");
  await expect(page.locator("#note")).toHaveAttribute("lang","pcm");
  await page.locator(".header-options summary").click();
  await page.fill("#note","میرا پیغام");
  await expect(page.locator(".header-options")).not.toHaveAttribute("open", "");
  await page.locator(".header-options summary").click();
  await page.selectOption("#languageSelect","ur");
  await expect(page.locator("#note")).toHaveValue("میرا پیغام");
  await page.selectOption("#languageSelect","en");
  await expect(page.locator("#partial-language-notice")).toBeHidden();
});

test("Bengali core text and controls remain selected",async ({page})=>{
  await page.goto("/");
  await page.locator(".header-options summary").click();
  await page.selectOption("#languageSelect","bn");
  await expect(page.locator("html")).toHaveAttribute("lang","bn");
  await expect(page.locator('[data-copy="8"]')).toHaveAttribute("lang","bn");
  await expect(page.locator("#local-action-title span")).toHaveAttribute("lang","bn");
  await expect(page.locator('[data-toggle="large-text"]')).toHaveText("লেখা বড় করুন");
  await expect(page.locator("#partial-language-notice")).toBeVisible();
});

test('Additional core language drafts switch without English fallbacks', async ({page}) => {
  await page.goto('/');
  await page.locator('.header-options summary').click();
  for (const lang of ['ru','ja','ur','vi','ar-EG','mr','te','pcm','ha']) {
    await page.selectOption('#languageSelect',lang);
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    await expect(page.locator('[data-copy="8"]')).toHaveAttribute('lang',lang);
    await expect(page.locator('#local-action-title span')).toHaveAttribute('lang',lang);
    await expect(page.locator('#partial-language-notice')).toBeVisible();
  }
});

test('every non-English main-page language explains partial draft coverage', async ({page}) => {
  for (const route of ['/','/start-here','/direction']) {
    await page.goto(route);
    await page.locator('.header-options summary').click();
    for (const lang of ['id','es','fr','pt','de','zh-CN','ar','hi','sw','bn','ur','ru','ja','pcm','ar-EG','mr','vi','te','ha']) {
      await page.selectOption('#languageSelect',lang);
      await expect(page.locator('#partial-language-notice')).toBeVisible();
      await expect(page.locator('#partial-language-notice')).toHaveAttribute('lang',lang);
    }
    await page.selectOption('#languageSelect','en');
    await expect(page.locator('#partial-language-notice')).toBeHidden();
  }
});

test('representative draft keeps entered information on the page',async ({page})=>{
  const requests=[];
  page.on('request',request=>requests.push({url:request.url(),body:request.postData()}));
  await page.goto('/find-representatives');
  await page.locator('#advancedDirectory > summary').click();
  await page.locator('#advancedComposer > summary').click();
  await expect(page.locator('#composer')).toBeVisible();
  await page.selectOption('#finderCountry','ca');
  await page.selectOption('#finderLevel','national');
  await expect(page.locator('#finderAdvice')).toContainText('1 starting point shown');
  await expect(page.getByRole('link',{name:'Canada — House of Commons member search',exact:true})).toBeVisible();
  await expect(page.locator('#directoryList a[href="https://www.gov.uk/find-local-council"]')).toBeHidden();
  await page.fill('#composerPlace','Private Example Town');
  await page.fill('#composerRecipient','office@example.gov');
  await page.fill('#composerSubject','A question');
  await page.fill('#composerMessage','Private example message');
  const link=page.locator('#composeEmail');
  await expect(link).toBeVisible();
  const url=new URL(await link.getAttribute('href'));
  expect(decodeURIComponent(url.pathname)).toBe('office@example.gov');
  expect(url.searchParams.get('body')).toContain('Private Example Town');
  expect(requests.some(request=>JSON.stringify(request).includes('Private Example Town'))).toBe(false);
  expect(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))).not.toContain('Private Example Town');
  await page.fill('#composerRecipient','not-an-email');
  await expect(link).toBeHidden();
  await page.click('#clearComposer');
  await expect(page.locator('#composerPlace')).toHaveValue('');
  await expect(page.locator('#composerRecipient')).toHaveValue('');
});

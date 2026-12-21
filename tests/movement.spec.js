const { test, expect } = require("@playwright/test");
for(const route of ["/","/start-here","/direction"]){
  test(route+" supports mobile reading in all languages", async ({page}) => {
    await page.goto(route);
    await page.locator('[data-toggle="large-text"]').click();
    await page.locator('[data-toggle="high-contrast"]').click();
    for(const width of [320,390,1024]){
      await page.setViewportSize({width,height:820});
      for(const lang of ["en","es","de","fr","pt","zh-CN","hi","sw","ar"]){
        await page.selectOption("#languageSelect",lang);
        await expect(page.locator("html")).toHaveAttribute("lang",lang);
        await expect(page.locator("html")).toHaveAttribute("dir",lang==="ar"?"rtl":"ltr");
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
  await expect(page.locator("details")).toHaveCount(5);
  await page.locator("summary").first().focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("details p").first()).toBeVisible();
});
test("copy only on request, without sending or persisting the draft",async ({page,context})=>{
  await context.grantPermissions(["clipboard-read","clipboard-write"]);
  await page.goto("/?ref=test");
  const requests=[];
  page.on("request",r=>requests.push(r.url()+" "+r.postData()));
  await page.fill("#note","private-test-draft");
  await page.selectOption("#languageSelect","es");
  await page.click("#copyNote");
  await expect(page.locator("#result")).toHaveText("Copiado");
  expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe("private-test-draft\nhttps://onetomorrow.today/");
  expect(requests.join(" ")).not.toContain("private-test-draft");
  expect(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))).not.toContain("private-test-draft");
});

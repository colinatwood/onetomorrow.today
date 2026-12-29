const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
test('hosting notice separates edge analytics, provider retention and disabled application services',async({browser})=>{
  const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:667}});
  const page=await context.newPage();
  const external=[];
  await context.route('**/*',route=>{
    if(new URL(route.request().url()).hostname!=='127.0.0.1'){external.push(route.request().url());return route.abort();}
    return route.continue();
  });
  await page.goto('/privacy');
  await expect(page.getByRole('heading',{name:'Hosting, security and analytics'})).toBeVisible();
  await expect(page.locator('main')).toContainText('Pages Web Analytics was already disabled');
  await expect(page.locator('main')).toContainText('Disable worldwide');
  await expect(page.locator('main')).toContainText('no longer contained the script');
  await expect(page.locator('main')).toContainText('forwarding rule is active');
  await expect(page.locator('main')).toContainText('31 days');
  await expect(page.locator('main')).toContainText('Direct sending is currently disabled.');
  await expect(page.locator('main')).toContainText('not independently verified');
  await expect(page.getByRole('link',{name:'Cloudflare Web Analytics FAQ'})).toHaveAttribute('referrerpolicy','no-referrer');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(external).toEqual([]);
  await context.close();
});
test('enforced deployed header excludes an injected analytics script in a synthetic response',async({page,context})=>{
  const csp=fs.readFileSync(path.join(root,'_headers'),'utf8').match(/^\s*Content-Security-Policy:\s*(.+)$/m)[1];
  const html=fs.readFileSync(path.join(root,'dist','privacy.html'),'utf8').replace('</body>','<script src="https://static.cloudflareinsights.com/beacon.min.js"></script></body>');
  const attempted=[];
  await context.route('https://static.cloudflareinsights.com/**',route=>{attempted.push(route.request().url());return route.fulfill({contentType:'application/javascript',body:'window.injectedBeaconExecuted=true;'});});
  await context.route('**/privacy',route=>route.fulfill({status:200,headers:{'content-type':'text/html; charset=utf-8','content-security-policy':csp},body:html}));
  const violation=page.waitForEvent('console',msg=>msg.text().includes('static.cloudflareinsights.com')&&msg.text().includes('Content Security Policy'));
  await page.goto('/privacy');
  await violation;
  await expect(page.getByRole('heading',{name:'Privacy',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>window.injectedBeaconExecuted)).toBeUndefined();
  expect(attempted).toEqual([]);
});

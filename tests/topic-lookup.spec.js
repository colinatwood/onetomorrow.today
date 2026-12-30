const { test, expect } = require('@playwright/test');
const { topics } = require('../data/topics.json');
const controls = '[data-topic-search], [data-topic-clear], [data-topic-filter], [data-topic-status-filter]';

test('work status has only actual work statuses and combines with branch selection', async ({page}) => {
  await page.goto('/topics?branch=future&status=proposed');
  const status = page.getByLabel('Work status');
  expect(await status.locator('option').evaluateAll(options => options.map(o => o.value))).toEqual(['all','proposed','researching','active']);
  await expect(status).toHaveValue('proposed');
  await expect(page.locator('[data-topic-filter="future"]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('[data-topic-card]:not([hidden])')).toHaveCount(topics.filter(t => t.branch === 'future' && t.status === 'proposed').length);
  await status.selectOption('active');
  await expect(page.locator('[data-topic-empty]')).toBeVisible();
  await expect(page.locator('[data-topic-count]')).toHaveText('0 topics shown');
  await page.getByRole('button',{name:'Clear',exact:true}).click();
  await expect(status).toHaveValue('all');
  await expect(page.getByRole('searchbox')).toBeFocused();
  await expect(page.locator('[data-topic-card]:not([hidden])')).toHaveCount(topics.length);
});

for (const blocked of ['disabled JavaScript','blocked script']) {
  test('topic list stays usable with '+blocked, async ({browser}) => {
    const ctx = await browser.newContext({javaScriptEnabled:blocked !== 'disabled JavaScript',viewport:{width:320,height:667}});
    const page = await ctx.newPage();
    try {
      if(blocked === 'blocked script') await page.route('**/script.js?*',route => route.abort());
      await page.goto('http://127.0.0.1:4173/topics?q=not-a-topic&branch=future');
      await expect(page.locator('[data-topic-fallback]')).toBeVisible();
      for(const control of await page.locator(controls).all()) await expect(control).toBeDisabled();
      await expect(page.locator('[data-topic-card]:not([hidden])')).toHaveCount(topics.length);
      await expect(page.locator('[data-topic-card] .topic-primary-link').first()).toBeVisible();
      await expect(page.locator('[data-topic-count]')).toHaveText(topics.length+' topics shown');
    } finally { await ctx.close(); }
  });
}

test('invalid status deep link is reset and search controls activate only after initialization',async ({page})=>{
  await page.goto('/topics?status=ja');
  await expect(page.locator('[data-topic-fallback]')).toBeHidden();
  await expect(page.getByLabel('Work status')).toHaveValue('all');
  for(const control of await page.locator(controls).all()) await expect(control).toBeEnabled();
  await expect(page.locator('[data-topic-card]:not([hidden])')).toHaveCount(topics.length);
  await expect(page).not.toHaveURL(/status=/);
});

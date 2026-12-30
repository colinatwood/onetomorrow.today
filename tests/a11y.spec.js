const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

const pages = require('../tools/public-files.json').filter(name=>name.endsWith('.html')).map(name=>name==='index.html'?'/':name==='404.html'?'/404.html':'/'+name.replace(/\.html$/,''));

for (const path of pages) {
  test(`${path} has no serious accessibility violations`, async ({ page }) => {
    await page.goto(path);
    for (const width of [320,1280]) {
      await page.setViewportSize({width,height:844});
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(results.violations.filter(violation => ["serious", "critical"].includes(violation.impact)),`${path} at ${width}px`).toEqual([]);
    }
  });
}

test("topic lookup tolerates a typo and filters by status", async ({ page }) => {
  await page.goto("/topics");
  await page.getByRole("searchbox").fill("goverance");
  await expect(page.getByRole("heading", { name: "Governance and corrections" })).toBeVisible();
  await page.getByLabel("Work status").selectOption("proposed");
  await expect(page.getByRole("heading", { name: "Governance and corrections" })).toBeHidden();
  // The expanded proposed AI-readiness topic also matches “governance”.
  await expect(page.getByRole("heading", { name: "Preparing for AGI and responsible AI" })).toBeVisible();
  const visible = page.locator("[data-topic-card]:not([hidden])");
  expect(await visible.evaluateAll(cards => cards.every(card => card.dataset.status === "proposed"))).toBe(true);
});

test("mobile horizon diagrams provide a visible exploration cue", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/today");
  await expect(page.locator(".mission-graphic")).toBeVisible();
  await expect(page.locator(".scroll-hint")).toBeVisible();
  await expect(page.locator(".change-roadmap li")).toHaveCount(5);
});

test("participation requires no sign-up form", async ({ page }) => {
  await page.goto("/join");
  await expect(page.locator("form")).toHaveCount(0);
});

test("governance offers guided public contribution paths", async ({ page }) => {
  await page.goto("/governance");
  await expect(page.getByRole("link", { name: "Open proposal form" })).toHaveAttribute("href", /template=proposal\.yml/);
  await expect(page.getByRole("link", { name: "Open correction form" })).toHaveAttribute("href", /template=correction\.yml/);
  await expect(page.getByRole("link", { name: "Open accessibility form" })).toHaveAttribute("href", /template=accessibility\.yml/);
  await expect(page.getByRole("link", { name: "Open status form" })).toHaveAttribute("href", /template=status-update\.yml/);
});


test('representative directories remain usable without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:4173/find-representatives');
  await page.locator('#advancedDirectory > summary').click();
  await page.locator('#advancedComposer > summary').click();
    await expect(page.getByLabel('Country or territory')).toBeDisabled();
    await expect(page.getByLabel('Level of government')).toBeDisabled();
    await expect(page.locator('#finderAdvice')).toContainText('All listed directories');
    await expect(page.locator('#directoryList a').first()).toBeVisible();
    await expect(page.getByRole('link', { name: /download the local template/i })).toBeVisible();
  } finally { await context.close(); }
});

test('directory filters announce results and remain usable if templates fail', async ({ page }) => {
  await page.route('**/assets/outreach-templates-v5.json', route => route.abort());
  await page.goto('/find-representatives');
  await page.locator('#advancedDirectory > summary').click();
  await page.locator('#advancedComposer > summary').click();
  await expect(page.getByLabel('Country or territory')).toBeEnabled();
  await page.getByLabel('Country or territory').selectOption('gb');
  await page.getByLabel('Level of government').selectOption('local');
  await expect(page.locator('#finderAdvice')).toContainText('2 starting points shown');
  await expect(page.getByRole('link', { name: 'United Kingdom — Find your local council', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'United Kingdom — Find your local councillors', exact: true })).toBeVisible();
  await expect(page.locator('#composerTemplateStatus')).toContainText('could not load');
  await expect(page.locator('#composerStatus')).toHaveAttribute('role','status');
  await page.locator('#composerRecipient').fill('office@example.gov');
  await page.locator('#composerSubject').fill('A question');
  await page.locator('#composerMessage').fill('I would like to learn about local plans.');
  await expect(page.locator('#composeEmail')).toBeVisible();
  await page.locator('#selectComposerMessage').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#composerMessage')).toBeFocused();
  const selection=await page.locator('#composerMessage').evaluate(el=>[el.selectionStart,el.selectionEnd,el.value.length]);
  expect(selection).toEqual([0,selection[2],selection[2]]);
  await page.locator('#clearComposer').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#composerMessage')).toHaveValue('');
  await expect(page.locator('#composeEmail')).toBeHidden();
});

test('local outreach accessibility controls work by keyboard and retain choices', async ({ page }) => {
  await page.goto('/local-government');
  const options=page.locator('.header-options');
  await options.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(options).toHaveAttribute('open','');
  for (const name of ['large-text','high-contrast','reduced-motion']) {
    const control=options.locator(`[data-toggle="${name}"]`);
    await expect(control).toHaveAttribute('aria-pressed','false');
    await control.focus();
    await page.keyboard.press('Enter');
    await expect(control).toHaveAttribute('aria-pressed','true');
    await expect(page.locator('body')).toHaveClass(new RegExp(name));
  }
  await page.reload();
  for (const name of ['large-text','high-contrast','reduced-motion']) {
    await expect(page.locator('body')).toHaveClass(new RegExp(name));
    await expect(page.locator(`[data-toggle="${name}"]`)).toHaveAttribute('aria-pressed','true');
  }
});

test('matching office records can be opened from the finder', async ({ page }) => {
  await page.goto('/find-representatives');
  await page.locator('#advancedDirectory > summary').click();
  await page.locator('#advancedComposer > summary').click();
  await page.getByLabel('Country or territory').selectOption('gh');
  await page.getByLabel('Level of government').selectOption('national');
  const view = page.getByRole('link', { name: 'View matching office contacts' });
  await expect(view).toBeVisible();
  await view.click();
  await expect(page.locator('#public-contact-register')).toHaveAttribute('open', '');
  await expect(page.getByRole('heading', { name: /Member of Parliament for Ashaiman/ })).toBeVisible();
});

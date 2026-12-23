const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

const pages = ["/", "/start-here", "/responses", "/conversation", "/local-government", "/government-tracker", "/outreach-templates", "/find-representatives", "/delete-data", "/shared-benefits", "/decision-guide", "/direction", "/today", "/tomorrow", "/future", "/topics", "/status", "/governance", "/why", "/plan", "/learn", "/join", "/news", "/privacy", "/terms", "/accessibility", "/404.html"];

for (const path of pages) {
  test(`${path} has no serious accessibility violations`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations.filter(violation => ["serious", "critical"].includes(violation.impact))).toEqual([]);
  });
}

test("topic lookup tolerates a typo and filters by status", async ({ page }) => {
  await page.goto("/topics");
  await page.getByRole("searchbox").fill("goverance");
  await expect(page.getByRole("heading", { name: "Governance and corrections" })).toBeVisible();
  await page.getByLabel("Work status").selectOption("proposed");
  await expect(page.locator("[data-topic-count]")).toContainText("0 topics");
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
    await expect(page.getByLabel('Country or territory')).toBeDisabled();
    await expect(page.getByLabel('Level of government')).toBeDisabled();
    await expect(page.locator('#finderAdvice')).toContainText('All listed directories');
    await expect(page.locator('#directoryList a').first()).toBeVisible();
    await expect(page.getByRole('link', { name: /download the templates/i })).toBeVisible();
  } finally { await context.close(); }
});

test('directory filters announce results and remain usable if templates fail', async ({ page }) => {
  await page.route('**/assets/outreach-templates-v1.json', route => route.abort());
  await page.goto('/find-representatives');
  await expect(page.getByLabel('Country or territory')).toBeEnabled();
  await page.getByLabel('Country or territory').selectOption('gb');
  await page.getByLabel('Level of government').selectOption('local');
  await expect(page.locator('#finderAdvice')).toContainText('starting point shown');
  await expect(page.getByRole('link', { name: 'United Kingdom — Find your local council', exact: true })).toBeVisible();
  await expect(page.locator('#composerStatus')).toContainText('could not load');
});

test('matching office records can be opened from the finder', async ({ page }) => {
  await page.goto('/find-representatives');
  await page.getByLabel('Country or territory').selectOption('gh');
  await page.getByLabel('Level of government').selectOption('national');
  const view = page.getByRole('link', { name: 'View matching office contacts' });
  await expect(view).toBeVisible();
  await view.click();
  await expect(page.locator('#public-contact-register')).toHaveAttribute('open', '');
  await expect(page.getByRole('heading', { name: /Member of Parliament for Ashaiman/ })).toBeVisible();
});

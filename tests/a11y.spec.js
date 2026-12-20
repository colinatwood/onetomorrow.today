const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

const pages = ["/", "/start-here", "/responses", "/conversation", "/shared-benefits", "/decision-guide", "/today", "/tomorrow", "/future", "/topics", "/status", "/governance", "/why", "/plan", "/learn", "/join", "/news", "/privacy", "/terms", "/accessibility", "/404.html"];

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

test("reply form requests only email and reply consent", async ({ page }) => {
  await page.goto("/join");
  await expect(page.getByLabel("Email address", { exact: true })).toBeVisible();
  await expect(page.getByLabel(/I would like a reply/)).toBeVisible();
  await expect(page.locator('[name="name"], [name="region"], [name="role"]')).toHaveCount(0);
  await expect(page.getByText("Weekly updates are not available yet.")).toBeVisible();
});

test("governance offers guided public contribution paths", async ({ page }) => {
  await page.goto("/governance");
  await expect(page.getByRole("link", { name: "Open proposal form" })).toHaveAttribute("href", /template=proposal\.yml/);
  await expect(page.getByRole("link", { name: "Open correction form" })).toHaveAttribute("href", /template=correction\.yml/);
  await expect(page.getByRole("link", { name: "Open accessibility form" })).toHaveAttribute("href", /template=accessibility\.yml/);
  await expect(page.getByRole("link", { name: "Open status form" })).toHaveAttribute("href", /template=status-update\.yml/);
});

for (const outcome of ["success", "failure"]) {
  test(`reply form announces and focuses ${outcome} feedback without sending email`, async ({ page }) => {
    await page.route("**/api/join", route => route.fulfill({
      status: outcome === "success" ? 200 : 503,
      contentType: "application/json",
      body: JSON.stringify(outcome === "success" ? { ok: true, reference: "test-reference" } : { error: "Test service unavailable" })
    }));
    await page.goto("/join");
    await page.getByLabel("Email address", { exact: true }).fill("visitor@example.invalid");
    await page.getByLabel(/I would like a reply/).check();
    await page.getByRole("button", { name: "Request a reply" }).click();
    const feedback = page.locator("[data-form-status]");
    await expect(feedback).toContainText(outcome === "success" ? "inbox delivery is not confirmed" : "Test service unavailable");
    await expect(feedback).toBeFocused();
    if (outcome === "failure") await expect(page.getByLabel("Email address", { exact: true })).toHaveValue("visitor@example.invalid");
  });
}

test("reply feedback does not move focus away from another control", async ({ page }) => {
  let finish;
  const waitForRelease = new Promise(resolve => { finish = resolve; });
  await page.route("**/api/join", async route => {
    await waitForRelease;
    await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Test service unavailable" }) });
  });
  await page.goto("/join");
  await page.getByLabel("Email address", { exact: true }).fill("visitor@example.invalid");
  await page.getByLabel(/I would like a reply/).check();
  await page.getByRole("button", { name: "Request a reply" }).click();
  await page.getByLabel("Email address", { exact: true }).focus();
  finish();
  await expect(page.locator("[data-form-status]")).toContainText("Test service unavailable");
  await expect(page.getByLabel("Email address", { exact: true })).toBeFocused();
});

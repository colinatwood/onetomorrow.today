const { test, expect } = require('@playwright/test');

const hasUnderline = async (locator) => (await locator.evaluate(el => getComputedStyle(el).textDecorationLine)).includes('underline');

for (const [forcedColors, colorScheme] of [['none', 'light'], ['active', 'light'], ['active', 'dark']]) {
  test.describe('selected controls under ' + forcedColors + ' / ' + colorScheme, () => {
    test.use({ forcedColors, colorScheme, viewport: { width: 320, height: 844 } });
    test('display settings keep a non-color selected-state cue on both layouts', async ({ page }) => {
      for (const route of ['/', '/today']) {
        await page.goto(route);
        expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(forcedColors === 'active');
        const options = page.locator('.header-options');
        await options.locator('summary').click();
        for (const name of ['large-text', 'high-contrast', 'reduced-motion']) {
          const control = options.locator(`[data-toggle="${name}"]`);
          await expect(control).toBeEnabled();
          if (await control.getAttribute('aria-pressed') === 'true') await control.click();
          await expect(control).toHaveAttribute('aria-pressed', 'false');
          expect(await hasUnderline(control)).toBe(false);
          await control.focus();
          await page.keyboard.press('Enter');
          await expect(control).toHaveAttribute('aria-pressed', 'true');
          expect(await hasUnderline(control), route + ' ' + name).toBe(true);
          expect(await control.evaluate(el => getComputedStyle(el).forcedColorAdjust)).toBe('auto');
          await expect(control).toBeFocused();
          expect(await control.evaluate(el => getComputedStyle(el).outlineStyle)).not.toBe('none');
          await page.keyboard.press('Enter');
          await expect(control).toHaveAttribute('aria-pressed', 'false');
          expect(await hasUnderline(control)).toBe(false);
        }
      }
    });

    test('topic selection keeps its cue after changing and clearing the filter', async ({ page }) => {
      await page.goto('/topics');
      const all = page.locator('[data-topic-filter="all"]');
      const today = page.locator('[data-topic-filter="today"]');
      await expect(all).toHaveAttribute('aria-pressed', 'true');
      expect(await hasUnderline(all)).toBe(true);
      expect(await hasUnderline(today)).toBe(false);
      await today.focus();
      await page.keyboard.press('Enter');
      await expect(today).toHaveAttribute('aria-pressed', 'true');
      await expect(all).toHaveAttribute('aria-pressed', 'false');
      await expect(page.locator('.topic-card:not([hidden])').first()).toHaveAttribute('data-branch', 'today');
      expect(await hasUnderline(today)).toBe(true);
      expect(await hasUnderline(all)).toBe(false);
      await all.click();
      expect(await hasUnderline(all)).toBe(true);
      expect(await hasUnderline(today)).toBe(false);
    });
  });
}

test('current navigation remains identifiable in forced colors on a narrow viewport', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.setViewportSize({ width: 320, height: 844 });
  for (const route of ['/today', '/tomorrow', '/future']) {
    await page.goto(route);
    const active = page.locator('.site-header .site-nav a[aria-current="page"]');
    await expect(active).toHaveCount(1);
    expect(await hasUnderline(active), route).toBe(true);
    const other = page.locator('.site-header .site-nav a:not([aria-current])').first();
    expect(await hasUnderline(other)).toBe(false);
  }
});

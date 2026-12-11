import {expect, test} from '@playwright/test';
import {docsPath} from './utils/docs-version';

for (const colorScheme of ['light', 'dark'] as const) {
  test(`documents honor the ${colorScheme} preference and persist the reader’s selection`, async ({page}) => {
    await page.emulateMedia({colorScheme});
    await page.goto(docsPath('routing'));
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', colorScheme);
    await expect(html).toHaveAttribute('data-has-hydrated', 'true');
    const themeColor = page.locator('meta[name="theme-color"]');
    await expect(themeColor).toHaveAttribute('content', colorScheme === 'dark' ? '#111110' : '#fdfdfc');
    const selected = colorScheme === 'light' ? 'dark' : 'light';
    const toggle = page.locator('.navbar-color-mode-toggle button');
    await toggle.click();
    await expect(html).toHaveAttribute('data-theme', 'light');
    if (selected === 'dark') await toggle.click();
    await expect(html).toHaveAttribute('data-theme', selected);
    await expect(themeColor).toHaveAttribute('content', selected === 'dark' ? '#111110' : '#fdfdfc');
    await page.reload();
    await expect(html).toHaveAttribute('data-theme', selected);
  });

  for (const prefix of ['', '/ja']) {
    for (const route of ['/', '/php/', '/rust/', '/go/', '/inertia/', '/starter-kits/',
      '/php/ai/', '/php/ai/sdk/', '/php/ai/boost/', '/php/ai/converse/', '/php/ai/agent-kit/', '/php/ai/mcp/', '/q/', '/404.html']) {
      test(`${prefix + route} follows the ${colorScheme} theme across the page`, async ({page}) => {
        await page.emulateMedia({colorScheme});
        await page.setViewportSize({width: 1440, height: 900});
        await page.goto(prefix + route);
        await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
        const nav = page.locator('.site-nav-shell');
        await expect(page.locator('.navbar-color-mode-toggle button')).toBeVisible();
        await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', colorScheme === 'dark' ? '#111110' : '#fdfdfc');
        const background = colorScheme === 'dark' ? 'rgb(17, 17, 16)' : 'rgb(253, 253, 252)';
        await expect(nav).toHaveCSS('background-color', background);
        await expect(page.locator('.site-footer')).toHaveCSS('background-color', background);
        if (route !== '/q/' && route !== '/404.html') {
          await expect(page.locator('main')).toHaveCSS('color-scheme', colorScheme);
          const colors = await page.locator('main').evaluate(el => {
            const rgb = (value: string) => value.match(/\d+/g)!.slice(0, 3).map(Number);
            const style = getComputedStyle(el);
            return {background: rgb(style.backgroundColor), text: rgb(style.color)};
          });
          expect(colors.background.every(value => colorScheme === 'dark' ? value < 40 : value > 240)).toBe(true);
          expect(colors.text.every(value => colorScheme === 'dark' ? value > 200 : value < 50)).toBe(true);
          for (const panel of await page.locator('main [role="tabpanel"], main [data-motion], main [data-modality]').all()) {
            const background = await panel.evaluate(el => getComputedStyle(el).backgroundColor.match(/\d+/g)!.slice(0, 3).map(Number));
            expect(background.every(value => colorScheme === 'dark' ? value < 50 : value > 230)).toBe(true);
          }
        }
        if (route === '/') {
          const paper = await page.locator('main').evaluate(el => getComputedStyle(el).backgroundColor);
          await expect(page.locator('.main-wrapper')).toHaveCSS('background-color', paper);
          await page.locator('#events').scrollIntoViewIfNeeded();
          await expect(page.locator('.main-wrapper')).toHaveCSS('background-color', paper);
        }
      });
    }

    test(`${prefix || 'ko'} mobile theme selection persists across pages and reloads from ${colorScheme}`, async ({page}) => {
      await page.setViewportSize({width: 390, height: 844});
      await page.emulateMedia({colorScheme});
      await page.goto(prefix + '/');
      await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
      await page.locator('.site-nav-mobile-toggle').click();
      const toggle = page.locator('.site-mobile-theme button');
      await toggle.click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
      if (colorScheme === 'light') await toggle.click();
      const selected = colorScheme === 'light' ? 'dark' : 'light';
      await expect(page.locator('html')).toHaveAttribute('data-theme', selected);
      await page.keyboard.press('Escape');
      await page.locator('.lh-product-body[href$="/rust/"]').click();
      await expect(page.locator('main.fw-rust')).toHaveCSS('color-scheme', selected);
      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('data-theme', selected);
      await expect(page.locator('main.fw-rust')).toHaveCSS('color-scheme', selected);
    });
  }
}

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

  for (const [route, palette] of [['/', 'light'], ['/go/', 'light'], ['/php/', 'light'], ['/rust/', 'dark']]) {
    test(`${route} keeps its ${palette} landing palette in a ${colorScheme} browser`, async ({page}) => {
      await page.emulateMedia({colorScheme});
      await page.goto(route);
      const nav = page.locator('.site-nav-shell');
      await expect(nav).toHaveAttribute('data-palette', palette);
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', palette === 'dark' ? '#111110' : '#fdfdfc');
      await expect(page.locator('.site-footer')).toHaveAttribute('data-palette', palette);
      await expect(nav).toHaveCSS('background-color', palette === 'dark' ? 'rgb(17, 17, 16)' : 'rgb(253, 253, 252)');
      await expect(page.locator('.navbar-color-mode-toggle')).toHaveCount(0);
    });
  }
}

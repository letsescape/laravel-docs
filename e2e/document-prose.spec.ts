import {expect, test} from '@playwright/test';

for (const [locale, prefix] of [['ko', ''], ['ja', '/ja']]) {
  test(`${locale} installation adapts its title and first section to the contents list`, async ({page}) => {
    await page.goto(prefix + '/php/docs/installation/');
    const article = page.locator('.theme-doc-markdown');
    const heading = article.locator('h2#meet-laravel');
    const paragraph = article.locator('h2#meet-laravel + p');

    await expect(paragraph).toHaveCSS('font-size', '16px');
    await expect(paragraph).toHaveCSS('line-height', '28px');
    await expect(paragraph).toHaveCSS(locale === 'ko' ? 'word-break' : 'line-break',
      locale === 'ko' ? 'keep-all' : 'strict');
    await expect(heading).toHaveCSS('font-weight', '500');
    await expect(article.locator('h2').nth(1)).toHaveCSS('padding-top', '40px');
    await expect(article.locator('h3').first()).toHaveCSS('font-size', '18px');

    for (const width of [390, 960, 1280, 1440]) {
      await page.setViewportSize({width, height: 900});
      await expect(article.locator('h1')).toHaveCSS('font-size', width < 1024 ? '32px' : '40px');
      await expect(article.locator('h1')).toHaveCSS('margin-bottom', '32px');
      await expect(article.locator(':scope > nav')).toHaveCSS('display', width < 1280 ? 'flex' : 'none');
      await expect(heading).toHaveCSS('padding-top', width < 1280 ? '40px' : '0px');
      await expect(heading).toHaveCSS('border-top-width', width < 1280 ? '1px' : '0px');
    }
  });
}

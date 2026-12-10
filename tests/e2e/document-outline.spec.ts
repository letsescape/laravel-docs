import {expect, test} from '@playwright/test';

for (const [prefix, name] of [['', '문서 내 탐색'], ['/ja', 'ページ内ナビゲーション']]) {
  test(`upgrade outline at ${prefix || '/'} uses the authored list`, async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await page.goto(prefix + '/php/docs/upgrade/');
    const outline = page.locator('.theme-doc-toc-desktop');
    const authored = page.locator('.theme-doc-markdown > nav a');
    expect(await outline.locator('a').evaluateAll(links => links.map(link => link.getAttribute('href'))))
      .toEqual(await authored.evaluateAll(links => links.map(link => link.getAttribute('href'))));
    await expect(outline.locator('a')).toHaveCount(2);
    await outline.locator('a').last().click();
    await expect(page).toHaveURL(/#upgrading-using-ai$/);
  });

  test(`document outline at ${prefix || '/'} follows headings and the selected theme`, async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await page.goto(prefix + '/php/docs/routing/');
    const outline = page.getByRole('complementary', {name});
    const first = outline.locator('a[href="#basic-routing"]');
    const nested = outline.locator('a[href="#redirect-routes"]');
    await expect(first).toHaveCSS('font-size', '13px');
    await expect(first).toHaveCSS('line-height', '20px');
    await expect(first).toHaveCSS('padding-inline-start', '14px');
    await expect(nested).toHaveCSS('padding-inline-start', '24px');
    await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
    await expect(outline.locator('[aria-current="location"]')).toHaveCount(0);
    await expect(first).toHaveCSS('border-inline-start-color', 'rgba(0, 0, 0, 0)');
    await page.locator('h2#basic-routing').evaluate(heading =>
      window.scrollBy({top: heading.getBoundingClientRect().top - 150, behavior: 'instant'}));
    await expect(first).toHaveAttribute('aria-current', 'location');
    await nested.click();
    await expect(page).toHaveURL(/#redirect-routes$/);
    await expect(nested).toHaveAttribute('aria-current', 'location');
    await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
    await expect(nested).toHaveAttribute('aria-current', 'location');
    const theme = page.locator('html');
    for (const [mode, color, active] of [
      ['light', 'rgb(99, 99, 94)', 'rgb(246, 21, 0)'],
      ['dark', 'rgb(181, 179, 173)', 'rgb(245, 48, 3)'],
    ]) {
      await theme.evaluate((el, value) => el.setAttribute('data-theme', value), mode);
      await expect(first).toHaveCSS('color', color);
      await expect(nested).toHaveCSS('border-inline-start-color', active);
      await expect(page.locator('.main-wrapper')).toHaveCSS('background-color',
        mode === 'dark' ? 'rgb(17, 17, 16)' : 'rgb(255, 255, 255)');
    }
    await page.reload();
    await expect(nested).toHaveAttribute('aria-current', 'location');
    await page.setViewportSize({width: 1279, height: 900});
    await expect(outline).toBeHidden();
  });
}

test('routing headings land below the document header and mobile navigation', async ({page}) => {
  for (const [width, offset] of [[390, 116], [960, 132], [1440, 132]]) {
    await page.setViewportSize({width, height: 900});
    await page.goto('/php/docs/routing/');
    await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
    const contents = page.locator(width < 1280 ? '.theme-doc-markdown > nav' : '.theme-doc-toc-desktop');
    for (const id of ['basic-routing', 'redirect-routes']) {
      await contents.locator(`a[href="#${id}"]`).click();
      await expect.poll(() => page.locator(`#${id}`).evaluate(heading =>
        Math.round(heading.getBoundingClientRect().top))).toBe(offset);
    }
  }
});

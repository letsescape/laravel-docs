import {expect, test} from '@playwright/test';
import {docsPathForVersion, hasLocalDocs, stableDocsVersions} from './utils/docs-version';

for (const framework of ['php', 'rust', 'go'].filter(hasLocalDocs)) {
  for (const {locale, prefix, theme, width} of [
    {locale: 'ko', prefix: '', theme: 'light', width: 1440},
    {locale: 'ja', prefix: '/ja', theme: 'dark', width: 390},
  ] as const) {
    test(`${framework} ${locale} renders code, inline identifiers, callouts and tables`, async ({page, context}) => {
      await page.setViewportSize({width, height: 900});
      await page.emulateMedia({colorScheme: theme});
      await page.goto(`${prefix}/${framework}/docs/routing/`);
      await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await page.evaluate(() => document.fonts.ready);

      const article = page.locator('.theme-doc-markdown');
      const code = article.locator(`pre.language-${framework}`).first();
      await expect(code).toHaveCSS('font-size', '13px');
      await expect(code).toHaveCSS('line-height', '26px');
      await expect(code.locator('code')).toHaveCSS('padding', width === 1440 ? '16px 64px 16px 16px' : '16px 16px 16px 0px');
      await expect(code).toHaveCSS('background-color', theme === 'dark' ? 'rgb(25, 25, 24)' : 'rgb(255, 255, 255)');
      await expect(code.locator('.token.keyword').first()).toHaveCSS('color',
        theme === 'dark' ? 'rgb(199, 146, 234)' : 'rgb(211, 47, 47)');
      const firstLine = code.locator('.token-line').first();
      expect(await firstLine.evaluate(el => getComputedStyle(el, '::before').content)).toContain('counter(');
      if (framework === 'php' && locale === 'ko') {
        const original = await code.locator('.token-line').allTextContents();
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        await code.locator('..').getByRole('button', {name: '클립보드에 코드 복사'}).click();
        await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(original.join('\n'));
      }
      const inlineCode = article.locator('p code').first();
      await expect(inlineCode).toHaveCSS('font-size', '14px');
      await expect(inlineCode).toHaveCSS('padding', '1px 4px');

      const warning = article.locator('blockquote.admonition-warning').first();
      await expect(warning).toHaveCSS('border-radius', '0px');
      await expect(warning).toHaveCSS('padding', width === 1440 ? '20px' : '16px');
      expect(await warning.evaluate(el => getComputedStyle(el, '::before').backgroundColor)).toBe('rgb(245, 48, 3)');
      if (framework === 'php') {
        const info = article.locator('blockquote.admonition-info').first();
        expect(await info.evaluate(el => getComputedStyle(el, '::before').backgroundColor)).toBe('rgb(141, 84, 197)');
      }

      if (width === 390) {
        const blocks = article.locator('pre.prism-code');
        const index = await blocks.evaluateAll(els => els.findIndex(el => el.scrollWidth > el.clientWidth));
        expect(index).toBeGreaterThanOrEqual(0);
        const scrollable = blocks.nth(index);
        await scrollable.focus();
        await scrollable.press('ArrowRight');
        await expect.poll(() => scrollable.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
        const wrap = scrollable.locator('..').getByRole('button', {name: '折り返し'});
        await wrap.click();
        await expect(scrollable.locator('code')).toHaveCSS('white-space', 'pre-wrap');
        expect(await scrollable.evaluate(el => el.scrollWidth)).toBe(await scrollable.evaluate(el => el.clientWidth));
        await wrap.click();
        await expect(scrollable.locator('code')).toHaveCSS('white-space', 'pre');
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      }

      if (framework === 'php') await page.goto(`${prefix}/php/docs/releases/`);
      const table = article.getByRole('table').first();
      await expect(table.getByRole('columnheader').first()).toHaveCSS('font-size', '11px');
      await expect(table.getByRole('cell').first()).toHaveCSS('line-height', '24px');
      await expect(table.locator('..')).toHaveCSS('overflow-x', 'auto');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    });
  }
}

test('a legacy PHP TIP retains its inline code and information icon', async ({page}) => {
  test.skip(!stableDocsVersions.includes('8.x'));
  await page.goto(docsPathForVersion('8.x', 'configuration'));
  const tip = page.locator('blockquote.admonition-info').filter({hasText: '서버 환경 변수'}).first();
  await expect(tip.locator('code').first()).toHaveText('.env');
  await expect(tip).not.toContainText('[!TIP]');
  expect(await tip.evaluate(el => getComputedStyle(el, '::before').backgroundColor)).toBe('rgb(141, 84, 197)');
});

for (const [locale, prefix] of [['ko', ''], ['ja', '/ja']]) {
  test(`${locale} wide document tables keep identifiers readable and scroll within the article`, async ({page}) => {
    await page.setViewportSize({width: 390, height: 900});
    await page.goto(`${prefix}/php/docs/contracts/`);
    const table = page.locator('.theme-doc-markdown table').first();
    const link = table.locator('tbody a').first();
    expect(await link.evaluate(el => el.getClientRects().length)).toBe(1);
    const wrapper = table.locator('..');
    expect(await wrapper.evaluate(el => el.scrollWidth)).toBeGreaterThan(await wrapper.evaluate(el => el.clientWidth));
    await link.focus();
    await link.press('ArrowRight');
    await expect.poll(() => wrapper.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
    await link.press('Tab');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    for (const theme of ['light', 'dark']) {
      await page.evaluate(value => { document.documentElement.dataset.theme = value; }, theme);
      await expect(table.locator('thead')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect(link).toHaveCSS('color', await table.evaluate(el => getComputedStyle(el).color));
    }

    await page.goto(`${prefix}/rust/docs/testing/`);
    const methods = page.locator('.theme-doc-markdown table').filter({hasText: 'assert_invalid'}).first();
    const header = (await methods.locator('thead').boundingBox())!;
    expect(header.height).toBeLessThan(80);
    const row = methods.locator('tbody tr').first();
    expect((await row.boundingBox())!.height).toBeLessThan(250);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });

  test(`${locale} Slack interaction setup keeps its route example in one Rust code block`, async ({page}) => {
    await page.goto(`${prefix}/rust/docs/slack/`);
    const code = page.locator('.theme-doc-markdown ol li pre.language-rust').filter({hasText: 'slack::interactions'});
    await expect(code).toHaveCount(1);
    await expect(code).toContainText('use laravel::slack;');
    await expect(code).toContainText('pub fn routes(route: &mut Router)');
    await expect(code).not.toContainText('```');
  });
}

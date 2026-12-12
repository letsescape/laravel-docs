import {expect, test} from '@playwright/test';
import {latestDocsVersion} from './utils/docs-version';

for (const [locale, label] of [['', 'Markdown 복사'], ['/ja', 'Markdown をコピー']]) {
  test(`Markdown copy is unavailable before hydration at ${locale || '/'}`, async ({page}) => {
    await page.route('**/assets/js/main.*.js', route => route.abort());
    await page.goto(`${locale}/php/docs/validation/`);
    await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'false');
    await expect(page.getByRole('link', {name: /Markdown/})).toHaveCount(0);
  });

  test(`Markdown stays accessible without JavaScript at ${locale || '/'}`, async ({browser, baseURL}) => {
    const page = await browser.newPage({baseURL, javaScriptEnabled: false});
    try {
      await page.goto(`${locale}/php/docs/validation/`);
      const link = page.getByRole('link', {name: locale ? 'Markdown を開く' : 'Markdown 열기'});
      await expect(link).toBeVisible();
      await link.click();
      await expect(page).toHaveURL(`${locale}/php/docs/${latestDocsVersion}/validation.md`);
    } finally {
      await page.close();
    }
  });

  for (const [framework, id, file] of [
    ['rust', 'license', 'LICENSE.md'], ['rust', 'upgrade', 'docs/upgrade.md'],
    ['go', 'license', 'LICENSE.md'], ['go', 'upgrade', 'docs/upgrade.md'],
  ]) {
    test(`${locale || 'ko'} ${framework} ${id} prints its published source and keeps mobile Markdown access`, async ({page}) => {
      await page.setViewportSize({width: 390, height: 844});
      await page.goto(`${locale}/${framework}/docs/${id}/`);
      await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
      const original = `https://github.com/laravel/${framework}-framework/blob/0.x/${file}`;
      await expect(page.getByRole('link', {name: label})).toHaveAttribute('href', `${locale}/${framework}/docs/0.x/${id}.md`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
      await page.emulateMedia({media: 'print'});
      await expect(page.locator('.docs-print-header')).toBeVisible();
      await expect(page.getByRole('link', {name: original, exact: true})).toHaveAttribute('href', original);
      await expect(page.locator('.docs-print-qr title')).toHaveText(original);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    });
  }

  for (const action of ['retry', 'navigation']) {
    test(`a delayed Markdown copy failure is ignored after ${action} at ${locale || '/'}`, async ({page}) => {
      await page.goto(`${locale}/php/docs/validation/`);
      await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
      const copy = await page.evaluateHandle((retry) => {
        let started = false;
        let rejectCopy: (reason: Error) => void;
        const pending = new Promise<void>((_, reject) => { rejectCopy = reject; });
        const navigations: string[] = [];
        window.navigation.addEventListener('navigate', event => navigations.push(event.destination.url));
        const write = () => {
          if (started && retry) return Promise.resolve();
          started = true;
          return pending;
        };
        Object.defineProperty(navigator, 'clipboard', {value: {write, writeText: write}});
        return {
          get started() { return started; },
          async fail() {
            navigations.length = 0;
            rejectCopy(new Error('Clipboard write failed'));
            await pending.catch(() => {});
            return navigations;
          },
        };
      }, action === 'retry');
      await page.getByRole('link', {name: label}).click();
      await expect.poll(() => copy.evaluate(state => state.started)).toBe(true);
      if (action === 'retry') {
        await page.getByRole('link', {name: label}).click();
        await expect(page.getByRole('link', {name: locale ? 'コピーしました' : '복사했습니다'})).toBeVisible();
        expect(await copy.evaluate(state => state.fail())).toEqual([]);
        await expect(page).toHaveURL(`${locale}/php/docs/validation/`);
        return;
      }
      await page.locator('.theme-doc-sidebar-container').getByRole('link', {name: 'Requests', exact: true}).click();
      await expect(page).toHaveURL(`${locale}/php/docs/requests/`);
      await expect(page.locator('article h1')).toHaveText('HTTP Requests');
      expect(await copy.evaluate(state => state.fail())).toEqual([]);
      await expect(page).toHaveURL(`${locale}/php/docs/requests/`);

      await page.getByRole('link', {name: label}).click();
      await expect(page).toHaveURL(`${locale}/php/docs/${latestDocsVersion}/requests.md`);
    });
  }

  test(`copies the published localized Markdown at ${locale || '/'}`, async ({page, context, request}) => {
    await page.goto(`${locale}/php/docs/validation/`);
    const link = page.getByRole('link', {name: label});
    const url = `${locale}/php/docs/${latestDocsVersion}/validation.md`;
    await expect(link).toHaveAttribute('href', url);
    const response = await request.get(url);
    expect(response.ok()).toBe(true);
    const markdown = await response.text();
    expect(markdown).toMatch(/^# Validation/);
    expect(markdown).toContain('<!-- Create Post Form -->');
    expect(markdown).toContain(`](${locale}/php/docs/requests/`);
    expect(markdown).not.toContain('<!-- # Validation');

    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await link.click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(markdown);
  });
}

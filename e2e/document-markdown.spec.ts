import {expect, test} from '@playwright/test';
import {latestDocsVersion} from './utils/docs-version';

for (const [locale, label] of [['', 'Markdown 복사'], ['/ja', 'Markdown をコピー']]) {
  test(`a delayed Markdown copy failure keeps the next document at ${locale || '/'}`, async ({page}) => {
    await page.goto(`${locale}/php/docs/validation/`);
    await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
    const copy = await page.evaluateHandle(() => {
      let started = false;
      let rejectCopy: (reason: Error) => void;
      const pending = new Promise<void>((_, reject) => { rejectCopy = reject; });
      const navigations: string[] = [];
      window.navigation.addEventListener('navigate', event => navigations.push(event.destination.url));
      const write = () => {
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
    });
    await page.getByRole('link', {name: label}).click();
    await expect.poll(() => copy.evaluate(state => state.started)).toBe(true);
    await page.locator('.theme-doc-sidebar-container').getByRole('link', {name: 'Requests', exact: true}).click();
    await expect(page).toHaveURL(`${locale}/php/docs/requests/`);
    await expect(page.locator('article h1')).toHaveText('HTTP Requests');
    expect(await copy.evaluate(state => state.fail())).toEqual([]);
    await expect(page).toHaveURL(`${locale}/php/docs/requests/`);

    await page.getByRole('link', {name: label}).click();
    await expect(page).toHaveURL(`${locale}/php/docs/${latestDocsVersion}/requests.md`);
  });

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

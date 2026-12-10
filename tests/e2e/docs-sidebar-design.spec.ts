import {expect, test} from '@playwright/test';

for (const locale of ['ko', 'ja']) {
  for (const mobile of [false, true]) {
    test(`${locale} ${mobile ? 'mobile' : 'desktop'} sidebar highlights the document and expands one category`, async ({page}) => {
      await page.setViewportSize({width: mobile ? 390 : 1440, height: 844});
      await page.emulateMedia({colorScheme: locale === 'ja' ? 'dark' : 'light'});
      await page.goto(`${locale === 'ja' ? '/ja' : ''}/php/docs/routing/`);
      await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
      if (mobile) await page.getByRole('button', {name: locale === 'ja' ? '目次' : '목차', exact: true}).click();

      const container = page.locator(mobile ? '#document-sidebar-panel' : '.theme-doc-sidebar-container nav.menu');
      if (!mobile) {
        await expect(page.locator('.theme-doc-sidebar-container')).toHaveCSS('border-right-color',
          locale === 'ja' ? 'rgb(34, 34, 33)' : 'rgb(233, 232, 230)');
      }
      const category = container.getByRole('button', {name: 'The Basics', exact: true});
      const routing = container.getByRole('link', {name: 'Routing', exact: true});
      await expect(category).toHaveAttribute('aria-expanded', 'true');
      await expect(category).toHaveCSS('font-size', '14px');
      await expect(category).toHaveCSS('font-weight', '500');
      await expect(routing).toHaveAttribute('aria-current', 'page');
      await expect(routing).toHaveCSS('color', locale === 'ja' ? 'rgb(245, 48, 3)' : 'rgb(208, 41, 2)');
      await expect(routing).toHaveCSS('border-left-color', 'rgb(245, 48, 3)');
      await expect(routing).toHaveCSS('line-height', '20px');
      await expect(routing).toHaveCSS('font-weight', '400');
      await expect(container).toHaveCSS('overscroll-behavior-y', 'contain');

      const prologue = container.getByRole('button', {name: 'Prologue', exact: true});
      await prologue.click();
      await expect(prologue).toHaveAttribute('aria-expanded', 'true');
      await expect(category).toHaveAttribute('aria-expanded', 'false');
      await expect(routing).toBeHidden();
    });
  }
}

import {test, expect, type Locator} from '@playwright/test';
import {docsPath, docsVersionsForFramework, hasLocalDocs, latestDocsVersion} from './utils/docs-version';

const locales = [{lang: 'ko', prefix: '', docs: '문서 탐색'}, {lang: 'ja', prefix: '/ja', docs: 'ドキュメントナビゲーション'}];
const frameworks = ['rust', 'go', 'php', 'inertia'];
const aiPages = ['ai', 'ai/sdk', 'ai/boost', 'ai/converse', 'ai/agent-kit', 'ai/mcp'];
const pages = [
  '/', ...frameworks.map(name => `/${name}/`), ...aiPages.map(slug => `/php/${slug}/`),
  ...['php', 'rust', 'go'].filter(hasLocalDocs).map(name => `/${name}/docs/routing/`),
  '/q/', '/404.html',
];

async function expectLinks(menu: Locator, paths: string[]) {
  for (const path of paths) {
    const target = menu.locator(`a[href="${path}"], a[href="${path}/"]`).filter({visible: true});
    await expect(target, path).toHaveCount(1);
    await expect(target, path).toBeVisible();
  }
}

async function expectControlsReachable(region: Locator) {
  const controls = region.locator('button, a[href], select').filter({visible: true});
  expect(await controls.count()).toBeGreaterThan(0);
  const obscured = await controls.evaluateAll(elements => elements.filter(element => {
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return box.x < -1 || box.right > innerWidth + 1 || !element.contains(hit);
  }).map(element => element.outerHTML.slice(0, 120)));
  expect(obscured).toEqual([]);
}

for (const {lang, prefix, docs} of locales) {
  for (const path of pages) {
    test(`${lang} ${path} desktop navigation and menu destinations`, async ({page}) => {
      await page.setViewportSize({width: 1440, height: 900});
      await page.goto(prefix + path, {waitUntil: 'domcontentloaded'});
      await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
      const nav = page.locator('.navbar');
      const items = nav.locator('.site-nav-shell > .site-nav-desktop').locator('a, button').filter({visible: true});
      await expect(items).toHaveText([
        'Cloud', 'Frameworks', 'AI', 'Community', 'Blog', 'Docs',
      ]);
      const brands = nav.getByRole('link', {name: 'Laravel', exact: true});
      await expect(brands).toHaveAttribute('href', prefix + '/');
      await expect(nav.getByRole('link', {name: 'Cloud', exact: true})).toHaveAttribute('href', 'https://laravel.com/cloud');
      await expect(nav.getByRole('link', {name: 'Blog', exact: true})).toHaveAttribute('href', 'https://laravel.com/blog');
      await expect(nav.locator('.site-nav-deploy').filter({visible: true})).toHaveAttribute('href', 'https://laravel.com/cloud');
      const documentation = nav.getByRole('link', {name: 'Docs', exact: true});
      await expect(documentation).toHaveAttribute('href', prefix + docsPath() + '/');
      if (path.startsWith('/php/docs/')) {
        await expect(documentation).toHaveAttribute('aria-current', 'location');
        const ink = await nav.locator('.site-nav-shell').evaluate(el => getComputedStyle(el).color);
        await expect(documentation).toHaveCSS('color', ink);
        const muted = await nav.getByRole('link', {name: 'Blog', exact: true}).evaluate(el => getComputedStyle(el).color);
        await expect(nav.getByRole('button', {name: 'Frameworks', exact: true})).toHaveCSS('color', muted);
      } else await expect(documentation).not.toHaveAttribute('aria-current');
      const frameworkMenu = nav.getByRole('button', {name: 'Frameworks', exact: true});
      await frameworkMenu.press('Enter');
      await expectLinks(nav, frameworks.map(name => prefix + '/' + name));
      await page.keyboard.press('Escape');
      await expect(frameworkMenu).toBeFocused();
      await nav.getByRole('button', {name: 'Community', exact: true}).click();
      await expectLinks(nav, ['https://laravel.com/community', 'https://laravel.com/partners']);
      await page.keyboard.press('Escape');
      const ai = nav.getByRole('button', {name: 'AI', exact: true});
      await ai.click();
      await expectLinks(nav, aiPages.map(slug => prefix + '/php/' + slug));
    });
  }

  for (const width of [320, 390, 767, 768, 799, 800, 912, 913, 940, 941, 960, 1023, 1024, 1280, 1440, 1536, 1920, 2560, 3440, 3840]) {
    for (const path of pages) {
      test(`${lang} ${width}px ${path} header controls fit`, {
        tag: [390, 800, 1024].includes(width) ? [] : ['@extended-viewport'],
      }, async ({page}) => {
        await page.setViewportSize({width, height: 900});
        await page.goto(prefix + path, {waitUntil: 'domcontentloaded'});
        await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
        await expect(page.locator('.site-nav-mobile-toggle')).toBeVisible({visible: width < 800});
        const header = await page.locator('.site-nav-shell').boundingBox();
        expect(header?.x, path).toBe(0);
        expect(header?.width, path).toBe(width);
        const gutter = width < 768 ? 24 : width < 1024 ? 48 : 32;
        const logo = page.locator('.site-nav-brand:visible .site-logo-mark');
        const box = await logo.boundingBox();
        expect(box?.x, path).toBe(gutter);
        expect(await page.locator('.navbar').evaluate(el => el.getBoundingClientRect().height)).toBe(width < 768 ? 48 : 64);
        if (width >= 800) {
          const deploy = page.locator('.site-nav-deploy:visible');
          expect(Math.round(await deploy.evaluate(el => el.getBoundingClientRect().right)), path).toBe(width - gutter);
        }
        if (path.includes('/docs/')) {
          const tools = page.locator(width < 1024 ? '.site-nav-actions' : '.theme-doc-sidebar-container');
          const version = docsVersionsForFramework(path.split('/')[1]).filter(name => name !== 'master' && name !== 'main')[0];
          await expect(page.getByRole('combobox', {name: lang === 'ja' ? 'ドキュメントのバージョン' : '문서 버전'})).toHaveValue(version);
          await expect(tools.locator('.DocSearch-Button')).toBeVisible();
          await expect(page.locator('.DocSearch-Button:visible')).toHaveCount(1);
          await expectControlsReachable(page.getByRole('navigation', {name: docs}));
        }
        await expectControlsReachable(page.locator('.navbar'));
        if (width <= 390) {
          await page.evaluate(async () => { document.documentElement.style.fontSize = '32px'; await document.fonts.ready; });
          await expectControlsReachable(page.locator('.navbar'));
        }
      });
    }
  }

  test(`${lang} wide header stays aligned through page navigation and scrolling`, async ({page}) => {
    await page.setViewportSize({width: 1920, height: 1080});
    await page.goto(prefix + '/');
    await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
    const nav = page.locator('.navbar');
    const header = nav.locator('.site-nav-shell');
    for (const [menu, label, path, content] of [
      ['Frameworks', 'Laravel PHP', '/php/', 'main.fw-php'],
      ['AI', 'Laravel AI SDK', '/php/ai/sdk/', 'main [data-product="sdk"]'],
      ['', 'Docs', docsPath() + '/', 'article h1'],
      ['', 'Laravel', '/', 'main.homepage'],
    ]) {
      if (menu) await nav.getByRole('button', {name: menu, exact: true}).click();
      await nav.getByRole('link', {name: label, exact: true}).click();
      await expect(page).toHaveURL(prefix + path);
      await expect(page.locator(content)).toBeVisible();
      await page.evaluate(() => window.scrollTo({top: 300, behavior: 'instant'}));
      await expect(header).toHaveAttribute('data-scrolled', 'true');
      const box = await header.boundingBox();
      expect(box).toMatchObject({x: 0, y: 0, width: 1920, height: 64});
      expect((await nav.locator('.site-logo-mark:visible').boundingBox())?.x).toBe(32);
      expect(await nav.locator('.site-nav-deploy:visible').evaluate(el => el.getBoundingClientRect().right)).toBe(1888);
      await expectControlsReachable(nav);
    }
  });

  test(`${lang} last AI link remains reachable on short screens`, async ({page}) => {
    await page.setViewportSize({width: 844, height: 280});
    await page.goto(prefix + '/');
    await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
    const header = page.locator('.site-nav-shell');
    await header.getByRole('button', {name: 'AI', exact: true}).press('ArrowUp');
    const lastLink = header.getByRole('link', {name: 'Laravel MCP'});
    await expect(lastLink).toBeFocused();
    await expect(lastLink).toBeInViewport({ratio: 1});
  });

  test(`${lang} sticky header and desktop menu respond to scroll, pointer and keyboard`, async ({page}) => {
    await page.setViewportSize({width: 960, height: 844});
    await page.goto(prefix + '/');
    await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
    const header = page.locator('.site-nav-shell');
    await page.evaluate(() => window.scrollTo({top: 300, behavior: 'instant'}));
    await expect(header).toHaveAttribute('data-scrolled', 'true');
    expect((await header.boundingBox())?.y).toBe(0);
    const trigger = header.getByRole('button', {name: 'Frameworks', exact: true});
    await trigger.hover();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).not.toHaveAttribute('aria-controls');
    await trigger.press('ArrowUp');
    await expect(header.locator('.site-nav-panel')).toHaveAttribute('id', (await trigger.getAttribute('aria-controls'))!);
    await expect(header.getByRole('link', {name: 'Inertia', exact: true})).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(header.getByRole('link', {name: 'Laravel Rust'})).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await trigger.click();
    await page.mouse.click(5, 200);
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
    await expect(header).not.toHaveAttribute('data-scrolled', 'true');
  });

  test(`${lang} mobile site menu traps focus, restores scroll and survives viewport changes`, async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await page.goto(prefix + '/php/');
    await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
    const menu = page.getByRole('dialog');
    const toggle = page.locator('.site-nav-mobile-toggle');
    await page.evaluate(() => { document.body.style.overflow = 'auto'; });
    await toggle.press('Space');
    await expect(menu).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe('hidden');
    const controls = menu.locator('a[href],button').filter({visible: true});
    await controls.last().focus();
    await page.keyboard.press('Tab');
    await expect(controls.first()).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(controls.last()).toBeFocused();
    await menu.getByRole('button', {name: 'Frameworks', exact: true}).press('Enter');
    await expectLinks(menu, frameworks.map(name => prefix + '/' + name));
    await menu.getByRole('button', {name: 'Frameworks', exact: true}).press('Enter');
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(toggle).toBeFocused();
    await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe('auto');
    await toggle.click();
    await page.setViewportSize({width: 800, height: 844});
    await expect(menu).toBeHidden();
    await page.setViewportSize({width: 799, height: 844});
    await toggle.click();
    await menu.getByRole('button', {name: 'Frameworks', exact: true}).click();
    await menu.locator(`a[href="${prefix}/go"], a[href="${prefix}/go/"]`).click();
    await expect(page).toHaveURL(url => url.pathname.replace(/\/$/, '') === prefix + '/go');
    await expect(menu).toBeHidden();
  });

  for (const path of pages) {
    test(`${lang} ${path} mobile menu opens the localized PHP installation guide`, async ({page}) => {
      await page.setViewportSize({width: 390, height: 844});
      await page.goto(prefix + path, {waitUntil: 'domcontentloaded'});
      await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
      await page.locator('.site-nav-mobile-toggle').click();
      const menu = page.getByRole('dialog');
      const docsLink = menu.getByRole('link', {name: 'Docs', exact: true});
      const target = prefix + docsPath() + '/';
      await expect(menu.locator('.site-mobile-links > a')).toHaveText(['Cloud', 'Blog', 'Docs']);
      await expect(menu.locator('.site-mobile-links > a, .site-mobile-links > .site-mobile-group > button')).toHaveText([
        'Cloud', 'Frameworks', 'AI', 'Community', 'Blog', 'Docs', lang === 'ja' ? '日本語' : '한국어',
      ]);
      await menu.getByRole('button', {name: 'AI', exact: true}).click();
      await expectLinks(menu, aiPages.map(slug => prefix + '/php/' + slug));
      await expect(docsLink).toHaveAttribute('href', target);
      await docsLink.click();
      await expect(page).toHaveURL(target);
      await expect(page.locator('article h1')).toBeVisible();
    });
  }

  test(`${lang} document navigation retains framework, version and topic`, async ({page}) => {
    await page.goto(prefix + '/php/docs/routing/');
    const nav = page.getByRole('navigation', {name: docs});
    const version = nav.getByRole('combobox', {name: lang === 'ja' ? 'ドキュメントのバージョン' : '문서 버전'});
    const frameworkSelect = nav.getByRole('combobox', {name: lang === 'ja' ? 'フレームワーク' : '프레임워크'});
    await expect(version).toHaveValue(latestDocsVersion);
    for (const [framework, name] of [['rust', 'Rust'], ['go', 'Go']]) {
      if (!hasLocalDocs(framework)) {
        await expect(frameworkSelect.locator(`option[value="${framework}"]`)).toHaveText(name);
        continue;
      }
      await frameworkSelect.selectOption(framework);
      await expect(page).toHaveURL(url => url.pathname === `${prefix}/${framework}/docs/routing/`);
      await expect(version.locator('option')).toHaveText(docsVersionsForFramework(framework));
      await page.goto(prefix + '/php/docs/billing/');
      await frameworkSelect.selectOption(framework);
      await expect(page).toHaveURL(url => url.pathname === `${prefix}/${framework}/docs/installation/`);
      await page.goto(prefix + '/php/docs/routing/');
    }
  });

  test(`${lang} unsupported PHP versions open the corresponding official edition`, async ({page}) => {
    const target = 'https://laravel.com/php/docs/7.x';
    await page.route(target, route => route.fulfill({contentType: 'text/html', body: '<title>7.x</title>'}));
    await page.goto(prefix + docsPath('routing'));
    const version = page.getByRole('combobox', {name: lang === 'ja' ? 'ドキュメントのバージョン' : '문서 버전'});
    await version.selectOption('7.x');
    await expect(page).toHaveURL(target);
  });

  test(`${lang} language selection retains the edition, topic and fragment`, async ({page}) => {
    const source = '/php/docs/12.x/routing/?source=bookmark#basic-routing';
    await page.goto(prefix + source);
    await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
    await page.locator('.site-nav-locale').filter({visible: true}).click();
    const nextLocale = lang === 'ko' ? 'ja' : 'ko';
    const target = (nextLocale === 'ja' ? '/ja' : '') + source;
    const link = page.locator('.navbar').getByRole('link', {name: nextLocale === 'ja' ? '日本語' : '한국어', exact: true});
    await expect(link).toHaveAttribute('lang', nextLocale);
    await expect(link).toHaveAttribute('hreflang', nextLocale);
    await expect(link).toHaveAttribute('href', target);
    await link.click();
    await expect(page).toHaveURL(url => url.pathname + url.search + url.hash === target);
    await expect(page.locator('html')).toHaveAttribute('lang', nextLocale);
    await expect(page.locator('#basic-routing')).toBeInViewport();
  });

  test(`${lang} search shortcuts do not open a hidden modal behind the mobile menu`, async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await page.goto(prefix + docsPath('routing'));
    await page.locator('.DocSearch-Button:visible').click();
    await expect(page.locator('.DocSearch-Input')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('.DocSearch-Button:visible')).toBeFocused();
    const toggle = page.locator('.site-nav-mobile-toggle');
    for (const shortcut of ['Control+k', '/']) {
      await toggle.click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.locator('.site-nav-brand')).toBeFocused();
      await page.keyboard.press(shortcut);
      await dialog.getByRole('button', {name: lang === 'ja' ? 'メニューを閉じる' : '메뉴 닫기'}).click();
      await expect(page.locator('.DocSearch-Container')).toHaveCount(0);
      await expect(toggle).toBeFocused();
    }
  });

  test(`${lang} site and document menus open independently on mobile`, async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await page.goto(prefix + docsPath('routing'));
    const tocToggle = page.locator('button[aria-controls="document-sidebar-panel"]');
    await tocToggle.click();
    const sidebar = page.locator('#document-sidebar-panel');
    await expect(sidebar).toBeVisible();
    await expect(sidebar.getByRole('link', {name: 'Changelog', exact: true})).toHaveAttribute('href', 'https://laravel.com/php/docs/changelog');
    await expect(page.getByRole('combobox', {name: lang === 'ja' ? 'ドキュメントのバージョン' : '문서 버전'})).toHaveValue(latestDocsVersion);
    await expect(page.locator('.site-mobile-menu')).toBeHidden();
    await sidebar.getByRole('link').last().focus();
    await page.keyboard.press('Tab');
    await expect(sidebar).toBeHidden();
    await expect(page.locator('main :focus')).toBeVisible();
    await tocToggle.press('Enter');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('combobox', {name: lang === 'ja' ? 'フレームワーク' : '프레임워크'})).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(tocToggle).toBeFocused();
    await expect(sidebar).toBeHidden();
    await tocToggle.click();
    await page.setViewportSize({width: 1180, height: 820});
    await expect(sidebar).toBeHidden();
    await page.setViewportSize({width: 390, height: 844});
    await page.locator('.site-nav-mobile-toggle').click();
    await expect(page.locator('.site-mobile-menu')).toBeVisible();
    await expect(tocToggle).toHaveAttribute('aria-expanded', 'false');
  });
}

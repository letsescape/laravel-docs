import {expect, test} from '@playwright/test';

for (const [locale, prefix, label] of [
  ['ko', '', '페이지 섹션'],
  ['ja', '/ja', 'ページ内のセクション'],
]) {
  test(`${locale} landing navigation distinguishes anchors at the same scroll position`, async ({page}) => {
    await page.setViewportSize({width: 1440, height: 1600});
    await page.emulateMedia({reducedMotion: 'reduce'});
    for (const [route, previous, last] of [
      ['/', 'writing', 'events'],
      ['/inertia/', 'inertia-faq', 'inertia-start'],
      ['/php/ai/boost/', 'boost-tooling', 'boost-start'],
    ]) {
      await page.goto(prefix + route);
      await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
      const nav = page.locator('main nav');
      for (const id of [last, previous, last]) {
        const link = nav.locator(`a[href="#${id}"]`);
        await link.click();
        await expect(page).toHaveURL(new RegExp('#' + id + '$'));
        await expect(link).toHaveAttribute('aria-current', 'location');
      }
    }
  });

  test(`${locale} command copy buttons are disabled before hydration`, async ({page}) => {
    await page.route('**/assets/js/main.*.js', route => route.abort());
    for (const route of ['/php/', '/starter-kits/', '/php/ai/boost/']) {
      await page.goto(prefix + route);
      await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'false');
      await expect(page.locator('main button[aria-label*="명령 복사"], main button[aria-label*="コマンドをコピー"]')).toBeDisabled();
    }
  });

  test(`${locale} starter kit layouts are disabled before hydration`, async ({page}) => {
    await page.route('**/assets/js/main.*.js', route => route.abort());
    await page.goto(prefix + '/starter-kits/');
    await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'false');
    await expect(page.locator('.sk-layout-options button:disabled')).toHaveCount(5);
    await expect(page.locator('.sk-layout-preview img')).toBeVisible();
  });

  test(`${locale} narrow starter kit code can be scrolled from the keyboard`, async ({page}) => {
    await page.setViewportSize({width: 320, height: 844});
    await page.goto(prefix + '/starter-kits/');
    const code = page.locator('.sk-layout-preview pre');
    await expect(code).toHaveAccessibleName('auth-layout.tsx');
    await code.focus();
    await expect(code).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => code.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
  });

  test(`${locale} starter kits keep navigation local and update layout previews`, async ({page}) => {
    await page.goto(prefix + '/php/');
    await page.locator('.fw-hero a[href="' + prefix + '/starter-kits/"]').click();
    await expect(page).toHaveURL(prefix + '/starter-kits/');
    await expect(page.locator('.sk-kits > li')).toHaveCount(4);
    await expect(page.locator('.site-nav-shell')).toHaveAttribute('data-palette', 'auto');
    for (const option of ['simple', 'card', 'split', 'sidebar', 'header']) {
      const button = page.locator('.sk-layout-options').getByRole('button', {name: option, exact: true});
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.sk-layout-preview code')).toContainText(`-${option}-layout`);
      await expect(page.locator('.sk-layout-preview img')).toHaveAttribute('src',
        `/images/starter-kits/configure/${option === 'sidebar' ? 'dashboard' : option}.png`);
      await expect.poll(() => page.locator('.sk-layout-preview img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    }
    for (const width of [1440, 390]) {
      await page.setViewportSize({width, height: 900});
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
    await page.locator('.fw-primary').last().click();
    await expect(page).toHaveURL(prefix + '/php/docs/starter-kits/');
    await expect(page.locator('article')).toBeVisible();
    await page.goto(prefix + '/inertia/');
    await page.locator('.fw-final a[href="' + prefix + '/starter-kits/"]').click();
    await expect(page).toHaveURL(prefix + '/starter-kits/');
  });

  for (const framework of ['php', 'rust', 'go', 'inertia']) {
    test(`${locale} ${framework} artwork animates and stops with reduced motion`, async ({page}) => {
      await page.setViewportSize({width: 1440, height: 900});
      await page.goto(`${prefix}/${framework}/`);
      const canvas = page.locator('.fw-page canvas');
      await expect(canvas).toBeVisible();
      const frame = await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL());
      await expect.poll(() => canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL())).not.toBe(frame);
      await page.emulateMedia({reducedMotion: 'reduce'});
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const still = await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL());
      await canvas.hover();
      await page.waitForTimeout(250);
      expect(await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL()) === still).toBe(true);
    });
  }

  test(`${locale} Inertia demos finish loading and replay on reentry`, async ({page}) => {
    await page.goto(`${prefix}/inertia/`);
    for (const [id, status] of [
      ['inertia-routing', '200'], ['inertia-forms', '302'], ['inertia-ssr', 'hydrated'],
      ['inertia-deferred', 'loaded'], ['inertia-infinite', 'page=4'],
    ]) {
      const demo = page.locator(`#${id} .fw-live-demo`);
      await demo.scrollIntoViewIfNeeded();
      await expect(demo.locator('.fw-preview-heading')).toContainText(status);
      if (id === 'inertia-forms') await expect(demo.locator('progress')).toHaveAttribute('value', '100');
      await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
      await expect(demo.locator('.fw-preview-heading')).not.toContainText(status);
    }
    await page.emulateMedia({reducedMotion: 'reduce'});
    await expect(page.locator('#inertia-forms .fw-preview-heading')).toContainText('302');
    await expect(page.locator('#inertia-ssr .fw-preview-heading')).toContainText('hydrated');
    await expect(page.locator('#inertia-deferred .fw-preview-heading')).toContainText('loaded');
  });

  test(`${locale} framework command copy reflects success, failure, and recovery`, async ({page}) => {
    await page.addInitScript(() => {
      let attempts = 0;
      Object.defineProperty(navigator, 'clipboard', {
        value: {writeText: async () => {
          if (++attempts === 2) throw new DOMException('Clipboard access denied', 'NotAllowedError');
        }},
      });
    });
    await page.goto(prefix + '/php/');
    await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
    const copy = page.getByRole('button', {name: (locale === 'ko' ? '명령 복사 ' : 'コマンドをコピー ') + 'laravel new example-app'});
    const status = page.locator('.fw-copy-wrap').getByRole('status');
    const done = locale === 'ko' ? '복사했습니다' : 'コピーしました';
    const failed = locale === 'ko' ? '명령을 선택해 복사하세요' : 'コマンドを選択してコピーしてください';
    for (const message of [done, failed, done]) {
      await copy.click();
      await expect(status).toHaveText(message);
    }
    await expect(status).toBeEmpty();
  });

  for (const framework of ['rust', 'go']) {
    test(`${locale} ${framework} landing and documentation aliases open local translations`, async ({page}) => {
      const root = `${prefix}/${framework}/docs`;
      await page.goto(`${prefix}/${framework}/`);
      const landing = page.locator('.fw-page');
      const start = landing.locator('.fw-primary').first();
      await expect(start).toHaveAttribute('href', root + '/installation/');
      const resources = await landing.locator('.fw-resource-list a').evaluateAll(links =>
        links.map(link => link.getAttribute('href')),
      );
      expect(resources.length).toBeGreaterThan(15);
      for (const href of resources) {
        if (href === `${prefix}/inertia`) continue;
        expect(href).toMatch(new RegExp(`^${root}/[^/]+/(?:#.+)?$`));
      }
      await start.click();
      await expect(page).toHaveURL(root + '/installation/');
      await expect(page.locator('article')).toContainText(locale === 'ko' ? '애플리케이션' : 'アプリケーション');
      for (const suffix of ['', '/0.x', '/0.x/installation']) {
        await page.goto(root + suffix);
        await expect(page).toHaveURL(root + '/installation/');
        await expect(page.locator('article')).toBeVisible();
      }
      await page.goto(root + '/validation/');
      await expect(page.locator('article')).toContainText(locale === 'ko' ? '유효성 검증' : 'バリデーション');
    });
  }

  test(`${locale} framework section navigation follows scrolling and FAQ opens one answer`, async ({page}) => {
    await page.setViewportSize({width: 960, height: 900});
    await page.goto(prefix + '/inertia/');
    await expect(page).toHaveTitle(locale === 'ko' ? /이너시아.*싱글 페이지 앱/ : 'イナーシャ | ララベル');
    const nav = page.getByRole('navigation', {name: label, includeHidden: true});
    await expect(page.locator('.fw-nav-column')).toBeHidden();

    await page.setViewportSize({width: 1280, height: 900});
    await expect(nav).toBeVisible();
    const forms = nav.locator('a[href="#inertia-forms"]');
    await forms.click();
    await expect(page).toHaveURL(/#inertia-forms$/);
    await expect(forms).toHaveAttribute('aria-current', 'location');

    const faq = page.locator('#inertia-faq');
    await faq.evaluate(el => el.scrollIntoView({block: 'start', behavior: 'instant'}));
    await expect(nav.locator('[aria-current="location"]')).toHaveAttribute('href', '#inertia-faq');
    await expect.poll(async () => Math.round((await nav.boundingBox())!.y)).toBe(96);

    const questions = faq.getByRole('button');
    await questions.nth(0).click();
    await expect(questions.nth(0)).toHaveAttribute('aria-expanded', 'true');
    await questions.nth(1).click();
    await expect(questions.nth(0)).toHaveAttribute('aria-expanded', 'false');
    await expect(faq.getByRole('region')).toHaveCount(1);
    const answerId = await questions.nth(1).getAttribute('aria-controls');
    await expect(faq.getByRole('region')).toHaveAttribute('id', answerId!);
    await questions.nth(1).click();
    await expect(faq.getByRole('region')).toHaveCount(0);
  });

  test(`${locale} PHP demo replays on entry and shows the full response with reduced motion`, async ({page}) => {
    await page.setViewportSize({width: 960, height: 900});
    await page.goto(prefix + '/php/');
    const section = page.locator('#php-build');
    const code = section.locator('.fw-example');
    const demo = section.locator('.fw-live-demo');
    const response = demo.locator('.fw-preview-heading');
    await expect(response).toContainText('pending');

    await demo.scrollIntoViewIfNeeded();
    await expect(response).toContainText('200');
    await expect(demo.locator('.fw-preview-reveal[data-visible="true"]')).toHaveCount(4);
    await expect(code.locator('.fw-code-typing').first()).not.toHaveCSS('animation-name', 'none');

    await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
    await expect(response).toContainText('pending');
    await page.emulateMedia({reducedMotion: 'reduce'});
    await expect(response).toContainText('200');
    await expect(demo.locator('.fw-preview-reveal[data-visible="true"]')).toHaveCount(4);
    await expect(code.locator('.fw-code-typing').first()).toHaveCSS('animation-name', 'none');
  });
}

import {expect, test} from '@playwright/test';

for (const prefix of ['', '/ja']) {
  const locale = prefix ? 'ja' : 'ko';

  for (const route of ['boost', 'sdk', 'mcp']) {
    test(`${locale} AI ${route} overflowing code is named and scrollable from the keyboard`, async ({page}) => {
      await page.setViewportSize({width: 390, height: 844});
      await page.emulateMedia({reducedMotion: 'reduce'});
      await page.goto(`${prefix}/php/ai/${route}/`);
      await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
      for (const code of await page.locator('main pre[aria-label]').all()) {
        await expect(code).toHaveRole('group');
      }
      let checked = 0;
      for (const code of await page.locator('main pre, main [role="tabpanel"], main [class*="command"] > code, main [class*="modalities"]').all()) {
        if (!await code.evaluate(el => el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX === 'auto')) continue;
        await code.scrollIntoViewIfNeeded();
        await code.focus();
        await expect(code).toBeFocused();
        await expect(code).toHaveAccessibleName(/.+/);
        await page.keyboard.press('ArrowRight', {delay: 150});
        await expect.poll(() => code.evaluate(el => el.scrollLeft), {
          message: await code.getAttribute('aria-label') || await code.getAttribute('aria-labelledby') || 'scrollable code',
        }).toBeGreaterThan(0);
        checked++;
      }
      expect(checked).toBeGreaterThan(0);
    });
  }

  for (const [route, count] of [['', 1], ['boost/', 1], ['converse/', 3], ['agent-kit/', 1]] as const) {
    test(`${locale} AI ${route || 'overview'} scenes complete and respect reduced motion`, async ({page}) => {
      await page.goto(`${prefix}/php/ai/${route}`);
      await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
      const scenes = page.locator('main [data-motion]');
      await expect(scenes).toHaveCount(count);
      for (const scene of await scenes.all()) {
        await scene.scrollIntoViewIfNeeded();
        await expect(scene).toHaveAttribute('data-motion', 'playing');
        await expect.poll(() => scene.evaluate(el => {
          const animations = el.getAnimations({subtree: true});
          return animations.length > 0 && animations.every(animation => animation.playState === 'finished');
        }), {timeout: 10000}).toBe(true);
        const output = scene.locator('[class*="reveal"], [class*="stream"] > span[aria-hidden]');
        expect(await output.count()).toBeGreaterThan(0);
        for (const element of await output.all()) await expect(element).toHaveCSS('opacity', '1');
      }
      if (route === 'converse/') {
        const frontend = page.locator('#converse-frontend');
        await frontend.getByRole('button', {name: 'Vue', exact: true}).click();
        await expect(frontend.locator('pre')).toContainText('v-slot');
        await frontend.getByRole('button', {name: 'React', exact: true}).click();
        await expect(frontend.locator('pre')).toContainText('messages.map');
      }
      await page.emulateMedia({reducedMotion: 'reduce'});
      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
      await expect(scenes).toHaveCount(count);
      for (const scene of await scenes.all()) {
        await expect(scene).toHaveAttribute('data-motion', 'still');
        expect(await scene.evaluate(el => el.getAnimations({subtree: true}).length)).toBe(0);
      }
    });
  }

  test(`${locale} AI command copy reflects success, failure, and recovery`, async ({page}) => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.addInitScript(() => {
      let attempts = 0;
      Object.defineProperty(navigator, 'clipboard', {
        value: {writeText: async () => {
          if (++attempts === 2) throw new DOMException('Clipboard access denied', 'NotAllowedError');
        }},
      });
    });
    await page.goto(`${prefix}/php/ai/boost/`);
    await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
    const copy = page.getByRole('button', {name: locale === 'ko' ? '설치 명령 복사' : 'インストールコマンドをコピー'});
    const command = copy.locator('..');
    const bounds = await command.boundingBox();
    const scrollArea = command.getByRole('group', {name: locale === 'ko' ? '설치 명령' : 'インストールコマンド'});
    await expect(scrollArea.getByRole('code')).toMatchAriaSnapshot('- code: composer require laravel/boost --dev');
    const success = locale === 'ko' ? '복사했습니다' : 'コピーしました';
    const failure = locale === 'ko' ? '복사 실패' : 'コピー失敗';
    for (const [icon, message] of [['✓', success], [failure, failure], ['✓', success]]) {
      await copy.click();
      await expect(copy).toHaveText(icon);
      await expect(command.getByRole('status')).toHaveText(message);
      await expect(command.getByRole('status')).toHaveCSS('clip-path', 'inset(50%)');
      expect(await command.boundingBox()).toEqual(bounds);
    }
    await expect(copy).toHaveText('⧉');
  });

  test(`${locale} AI landing FAQ fits a narrow screen`, async ({page}) => {
    await page.setViewportSize({width: 320, height: 844});
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.goto(`${prefix}/php/ai/boost/`);
    await expect(page).toHaveTitle(locale === 'ko' ? /Laravel Boost.*코딩 에이전트/ : 'Laravel Boost | Laravel');
    await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    const questions = page.locator('#boost-faq').getByRole('button');
    await questions.nth(0).click();
    await expect(questions.nth(0)).toHaveAttribute('aria-expanded', 'true');
    await questions.nth(1).click();
    await expect(questions.nth(0)).toHaveAttribute('aria-expanded', 'false');
    await expect(questions.nth(1)).toHaveAttribute('aria-expanded', 'true');
    await questions.nth(1).click();
    await expect(questions.nth(1)).toHaveAttribute('aria-expanded', 'false');
  });

  test(`${locale} SDK demos respond to scrolling and pointer input`, async ({page}) => {
    await page.setViewportSize({width: 1280, height: 900});
    await page.goto(`${prefix}/php/ai/sdk/`);
    await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
    const capabilities = page.locator('#sdk-capabilities [data-playing]');
    await capabilities.scrollIntoViewIfNeeded();
    await expect(capabilities).toHaveAttribute('data-playing', 'true');
    const cards = capabilities.locator('[data-active]');
    await expect(cards).toHaveCount(6);
    await cards.nth(3).hover();
    await expect(cards.nth(3)).toHaveAttribute('data-active', 'true');
    await page.mouse.move(0, 0);
    await expect(cards.nth(3)).toHaveAttribute('data-active', 'false', {timeout: 8000});
    const failover = page.locator('#sdk-failover [data-playing]');
    await failover.scrollIntoViewIfNeeded();
    await expect(failover).toHaveAttribute('data-playing', 'true');
    await expect(failover.locator('dl')).toHaveCSS('opacity', '1');
    await expect(failover.getByText('inputTokens')).toBeVisible();
  });
  test(`${locale} AI examples switch category, files, and code`, async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await page.goto(`${prefix}/php/ai/sdk/`);
    const agents = page.locator('#sdk-agents-code');
    const agentCategories = agents.getByRole('group').getByRole('button');
    await expect(agentCategories).toHaveCount(8);
    await agentCategories.nth(1).click();
    const contextFile = agents.getByRole('tab', {name: 'ConversationalAgent.php'});
    await expect(contextFile).toHaveAttribute('aria-selected', 'true');
    await agents.getByRole('tab', {name: 'RememberingAgent.php'}).click();
    await expect(agents.getByRole('tabpanel')).toContainText('class RememberingAgent');
    await agentCategories.last().click();
    await expect(agents.getByRole('tab', {name: 'documents.php'})).toHaveAttribute('aria-selected', 'true');
    await agentCategories.nth(1).click();
    await expect(contextFile).toHaveAttribute('aria-selected', 'true');

    const media = page.locator('#sdk-multimodal');
    const mediaCategories = media.getByRole('group').getByRole('button');
    await expect(mediaCategories).toHaveCount(6);
    await mediaCategories.nth(1).click();
    await expect(media.getByRole('tab', {name: 'audio.php'})).toHaveAttribute('aria-selected', 'true');
    await expect(media.getByRole('tabpanel')).toContainText('Audio::');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

    await page.goto(`${prefix}/php/ai/mcp/`);
    const mcp = page.locator('#mcp-examples');
    const mcpCategories = mcp.getByRole('group').getByRole('button');
    await expect(mcpCategories).toHaveCount(5);
    await mcp.getByRole('tab', {name: 'Flightio.php'}).focus();
    await page.keyboard.press('ArrowRight');
    await expect(mcp.getByRole('tab', {name: 'routes/ai.php'})).toBeFocused();
    await expect(mcp.getByRole('tabpanel')).toContainText('Mcp::web(');
    await mcpCategories.nth(1).click();
    await expect(mcp.getByRole('tab', {name: 'Book.php'})).toHaveAttribute('aria-selected', 'true');
    await mcp.getByRole('tab', {name: 'Search.php'}).click();
    await expect(mcp.getByRole('tabpanel')).toContainText('class Search extends Tool');
    await mcpCategories.last().click();
    await expect(mcp.getByRole('tab', {name: 'BookTest.php'})).toHaveAttribute('aria-selected', 'true');
    await expect(mcp.getByRole('tabpanel')).toContainText('assertHasErrors');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
}

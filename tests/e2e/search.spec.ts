import {test, expect, type Page, type Route} from '@playwright/test';
import versions from '../../content/versions/php.json';
import {docsPathForVersion, docsVersionsForFramework} from './utils/docs-version';

const stable = versions.find((version) => version !== 'master')!;
const frameworkVersions = Object.fromEntries(['rust', 'go'].map(framework =>
  [framework, docsVersionsForFramework(framework)],
));

function routing(framework: string, version: string) {
  if (framework === 'php') return docsPathForVersion(version, 'routing') + '/';
  const latest = frameworkVersions[framework].find(item => item !== 'main');
  return `/${framework}/docs/${version === latest ? '' : version + '/'}routing/`;
}

const versionSelect = 'select[name="version"]';
const frameworkSelect = 'select[name="framework"]';

async function mockSearch(page: Page, totalPages = 1, hash = '') {
  const filters: string[] = [];
  await page.route(/https:\/\/[^/]+\.algolia(?:\.net|net\.com)\//, async (route) => {
    const {requests} = route.request().postDataJSON();
    const results = requests.map((request: {params?: string; query?: string; facetFilters?: string[]; hitsPerPage?: number; page?: number}) => {
      const params = typeof request.params === 'string'
        ? Object.fromEntries(new URLSearchParams(request.params)) : request;
      const facets = JSON.stringify(params.facetFilters);
      if (Number(params.hitsPerPage) !== 0) filters.push(facets);
      const scope = /docs-(default|rust|go)-([\w.]+)/.exec(facets);
      const framework = scope?.[1] === 'default' ? 'php' : scope?.[1] ?? 'php';
      const version = scope?.[2] ?? stable;
      const prefix = facets.includes('language:ja') ? '/ja' : '';
      const hierarchy = {lvl0: 'Documentation', lvl1: 'Routing', lvl2: null, lvl3: null, lvl4: null, lvl5: null, lvl6: null};
      return {
        hits: Array.from({length: totalPages > 1 ? 15 : 1}, (_, index) => ({
          objectID: `${prefix}-${version}-routing-${params.page ?? 0}-${index}`,
          url: `https://laravel.chanhyung.kim${prefix}${routing(framework, version)}${hash}`,
          type: 'lvl1',
          hierarchy,
          content: null,
          _highlightResult: {hierarchy: {lvl0: {value: 'Documentation'}, lvl1: {value: 'Routing'}}},
        })),
        nbHits: 100,
        nbPages: totalPages,
        page: Number(params.page ?? 0),
        hitsPerPage: 20,
        processingTimeMS: 1,
        query: params.query ?? 'routing',
        facets: {},
      };
    });
    await route.fulfill({json: {results}});
  });
  return filters;
}

for (const {locale, prefix} of [{locale: 'ko', prefix: ''}, {locale: 'ja', prefix: '/ja'}]) {
  test(`${locale} search results land below the document navigation`, async ({page}) => {
    await mockSearch(page, 1, '#redirect-routes');
    for (const width of [390, 1280, 1440]) {
      await page.setViewportSize({width, height: 900});
      await page.goto(`${prefix}/q/?q=routing`);
      await page.locator('main article a').click();
      await expect(page).toHaveURL(`${prefix}/php/docs/routing/#redirect-routes`);
      await expect(page.locator('html')).toHaveClass(/\bdocs-doc-page\b/);
      await expect.poll(() => page.locator('#redirect-routes').evaluate(heading =>
        Math.round(heading.getBoundingClientRect().top))).toBe(width === 390 ? 116 : 132);
    }
  });

  test(`${locale} full search reports an error and retries the same query`, async ({page}) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await mockSearch(page);
    const endpoint = /https:\/\/[^/]+\.algolia(?:\.net|net\.com)\//;
    const fail = (route: Route) =>
      route.fulfill({status: 403, json: {message: 'Search unavailable'}});
    await page.route(endpoint, fail);
    await page.goto(prefix + '/q/');
    const main = page.getByRole('main');
    await expect(main).toHaveCount(1);
    await main.getByRole('searchbox').fill('routing');
    await expect(main.getByRole('alert')).toHaveText(locale === 'ko'
      ? '검색 결과를 불러오지 못했습니다.' : '検索結果を読み込めませんでした。');
    await expect(main.locator('[class*="loadingSpinner"]')).toHaveCount(0);
    await page.unroute(endpoint, fail);
    await main.getByRole('button', {name: locale === 'ko' ? '다시 시도' : '再試行'}).click();
    await expect(main.locator(`article a[href="${prefix}${routing('php', stable)}"]`)).toBeVisible();
    await expect(main.getByRole('alert')).toHaveCount(0);
    await expect(main).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test(`${locale} direct search links hydrate with the requested scope`, async ({page}) => {
    const errors: Error[] = [];
    page.on('pageerror', error => errors.push(error));
    await mockSearch(page);
    for (const [framework, version] of [['php', '11.x'], ['rust', '0.x'], ['go', 'main']]) {
      if (framework !== 'php' && !frameworkVersions[framework].includes(version)) continue;
      await page.goto(`${prefix}/q/?q=routing&framework=${framework}&version=${version}`);
      await expect(page.locator(frameworkSelect)).toHaveValue(framework);
      await expect(page.locator(versionSelect)).toHaveValue(version);
      await expect(page.locator(versionSelect)).toHaveAccessibleName(
        locale === 'ko' ? '문서 버전' : 'ドキュメントのバージョン',
      );
      await expect(page.getByText(locale === 'ko' ? '검색 결과 100건' : '検索結果 100 件')).toBeVisible();
    }
    await page.goto(`${prefix}/q/?q=routing&version=11.x`);
    await expect(page.locator(frameworkSelect)).toHaveValue('php');
    await expect(page.locator(versionSelect)).toHaveValue('11.x');
    await expect(page.locator('main article a')).toHaveAttribute('href', `${prefix}/php/docs/11.x/routing/`);
    expect(errors).toEqual([]);
  });

  test(`${locale} full search defaults to stable and applies every selected version`, async ({page}) => {
    const filters = await mockSearch(page);
    await page.goto(`${prefix}/q/?q=routing`);
    await expect(page.locator(versionSelect)).toHaveValue(stable);
    await expect(page.locator(versionSelect)).toHaveAccessibleName(
      locale === 'ko' ? '문서 버전' : 'ドキュメントのバージョン',
    );
    for (const version of versions) {
      filters.length = 0;
      await page.locator(versionSelect).selectOption(version);
      await expect.poll(() => filters.some((value) => value.includes(`docs-default-${version}`))).toBe(true);
      await expect(page.locator(`main article a[href="${prefix}${routing('php', version)}"]`).first()).toBeVisible();
      expect(filters.every((value) => value.includes(`language:${locale}`) &&
        (value.match(/docusaurus_tag:/g) ?? []).length === 1), JSON.stringify(filters)).toBe(true);
    }
  });

  test(`${locale} opens the document menu and searches on mobile`, async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await mockSearch(page);
    await page.goto(prefix + routing('php', '11.x'));
    const menu = page.getByRole('button', {name: locale === 'ko' ? '목차' : '目次', exact: true});
    const heading = page.locator('article h2[id]').nth(2);
    await heading.evaluate((element) => element.scrollIntoView());
    await expect(menu).toBeInViewport();
    const menuBox = (await menu.boundingBox())!;
    expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual(menuBox.y + menuBox.height);
    await menu.click();
    const nav = page.getByRole('navigation', {name: locale === 'ko' ? '문서 탐색' : 'ドキュメントナビゲーション'});
    const panel = page.locator('#document-sidebar-panel');
    const panelBox = (await panel.boundingBox())!;
    expect(panelBox.x).toBe(0);
    expect(panelBox.width).toBe(390);
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
    await expect(panel).toBeHidden();
    await menu.click();
    await expect(nav.getByRole('combobox', {name: locale === 'ko' ? '프레임워크' : 'フレームワーク'})).toHaveValue('php');
    const version = page.getByRole('combobox', {name: locale === 'ko' ? '문서 버전' : 'ドキュメントのバージョン'});
    await expect(version).toHaveValue('11.x');
    await version.selectOption(stable);
    await expect(page).toHaveURL(new RegExp(routing('php', stable) + '$'));
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    const button = page.locator('.site-nav-actions .DocSearch-Button');
    await button.click();
    await expect(page.locator('.DocSearch-Input')).toBeFocused();
    await expect(page.locator('#__docusaurus')).toHaveJSProperty('inert', true);
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();
    await expect(page.locator('#__docusaurus')).toHaveJSProperty('inert', false);
  });

  test(`${locale} documents without a sidebar retain search on desktop and mobile`, async ({page}) => {
    await mockSearch(page);
    for (const width of [1440, 390]) {
      await page.setViewportSize({width, height: 900});
      for (const path of ['/php/docs/license/', '/rust/docs/upgrade/', '/go/docs/upgrade/']) {
        await page.goto(prefix + path);
        await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
        await expect(page.locator('.theme-doc-sidebar-container')).toHaveCount(0);
        const button = page.locator('.DocSearch-Button:visible');
        await expect(button).toHaveCount(1);
        await button.click();
        await expect(page.locator('.DocSearch-Input')).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(button).toBeFocused();
      }
    }
  });

  for (const framework of ['rust', 'go']) {
    const publishedVersions = frameworkVersions[framework];
    const published = publishedVersions.length > 0;
    test(`${locale} ${framework} navigation and search use published documentation`, async ({page}) => {
      const filters = await mockSearch(page);
      const nav = page.getByRole('navigation', {name: locale === 'ko' ? '문서 탐색' : 'ドキュメントナビゲーション'});
      await page.goto(prefix + docsPathForVersion(stable, 'billing'));
      const frameworkPicker = nav.getByRole('combobox', {name: locale === 'ko' ? '프레임워크' : 'フレームワーク'});
      const versionPicker = nav.getByRole('combobox', {name: locale === 'ko' ? '문서 버전' : 'ドキュメントのバージョン'});
      if (published) {
        await frameworkPicker.selectOption(framework);
        await expect(page).toHaveURL(`${prefix}/${framework}/docs/installation/`);
      }
      await page.goto(prefix + routing('php', stable));
      if (!published) {
        await page.goto(`${prefix}/q/`);
        await expect(page.locator(`${frameworkSelect} option[value="${framework}"]`)).toHaveCount(0);
        return;
      }
      await frameworkPicker.selectOption(framework);
      const latest = publishedVersions.find(version => version !== 'main')!;
      await expect(page).toHaveURL(new RegExp(`${prefix}${routing(framework, latest)}$`));
      await expect.poll(() => versionPicker.locator('option').evaluateAll(options =>
        options.map(option => (option as HTMLOptionElement).value),
      )).toEqual(publishedVersions);
      for (const version of publishedVersions) {
        await versionPicker.selectOption(version);
        await expect(page).toHaveURL(new RegExp(`${routing(framework, version)}$`));
        filters.length = 0;
        await page.locator('.DocSearch-Button:visible').click();
        await page.locator('.DocSearch-Input').fill('routing');
        await page.locator('.DocSearch-Container a[href*="/q/?"]').click();
        await expect(page.locator(frameworkSelect)).toHaveValue(framework);
        await expect(page.locator(versionSelect)).toHaveValue(version);
        await expect(page.locator(`main article a[href="${prefix}${routing(framework, version)}"]`).first()).toBeVisible();
        expect(filters.every((f) => f.includes(`language:${locale}`) &&
          f.includes(`docs-${framework}-${version}`) && (f.match(/docusaurus_tag:/g) ?? []).length === 1)).toBe(true);
        await page.goto(`${prefix}/q/?q=routing`);
        await expect(page.locator(frameworkSelect)).toHaveValue(framework);
        await expect(page.locator(versionSelect)).toHaveValue(version);
        await page.goto(prefix + routing(framework, version));
      }
    });
  }

  for (const version of ['11.x', 'master']) {
    test(`${locale} ${version} modal keeps its version in full search`, async ({page}) => {
      const filters = await mockSearch(page);
      await page.goto(`${prefix}${routing('php', version)}`);
      await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
      await page.locator('.DocSearch-Button').click();
      await page.locator('.DocSearch-Input').fill('routing');
      const fullSearch = page.locator('.DocSearch-Container a[href*="/q/?"]');
      await expect(fullSearch).toBeVisible();
      await fullSearch.click();
      await expect(page.locator(versionSelect)).toHaveValue(version);
      await expect(page.locator('.DocSearch-Container')).toHaveCount(0);
      await expect(page.locator(`main article a[href="${prefix}${routing('php', version)}"]`).first()).toBeVisible();
      expect(filters.every((value) => value.includes(`docs-default-${version}`)), JSON.stringify(filters)).toBe(true);
      await page.reload();
      await expect(page.locator(versionSelect)).toHaveValue(version);
    });
  }
}

for (const delayedPage of [0, 1]) {
  test(`full search discards an old version's delayed page ${delayedPage}`, async ({page}) => {
    await mockSearch(page, delayedPage + 1);
    let releaseResponse!: () => void;
    const responseGate = new Promise<void>((resolve) => { releaseResponse = resolve; });
    let delayedRequest = false;
    await page.route(/https:\/\/[^/]+\.algolia(?:\.net|net\.com)\//, async (route) => {
      const {requests} = route.request().postDataJSON();
      const request = requests[0];
      const params = typeof request.params === 'string'
        ? Object.fromEntries(new URLSearchParams(request.params)) : request;
      if (JSON.stringify(params.facetFilters).includes('docs-default-11.x') && Number(params.page ?? 0) === delayedPage) {
        delayedRequest = true;
        await responseGate;
      }
      await route.fallback();
    });

    await page.goto('/q/?q=routing');
    await expect(page.locator(`main article a[href="${routing('php', stable)}"]`).first()).toBeVisible();
    await page.locator(versionSelect).selectOption('11.x');
    if (delayedPage === 1) {
      await expect(page.locator('main article a[href="/php/docs/11.x/routing/"]').first()).toBeVisible();
      await page.waitForTimeout(100);
      await page.locator('[class*="loader_"]').evaluate((element) => element.scrollIntoView({block: 'center'}));
    }
    await expect.poll(() => delayedRequest).toBe(true);
    await page.locator(versionSelect).selectOption(stable);
    await expect(page.locator(`main article a[href="${routing('php', stable)}"]`).first()).toBeVisible();
    const delayedResponse = page.waitForResponse((response) =>
      response.request().postData()?.includes('docs-default-11.x') === true,
    );
    releaseResponse();
    await (await delayedResponse).finished();
    await page.waitForTimeout(200);
    await expect(page.locator(versionSelect)).toHaveValue(stable);
    await expect(page.locator('main article a[href="/php/docs/11.x/routing/"]')).toHaveCount(0);
    await expect(page.locator(`main article a[href="${routing('php', stable)}"]`).first()).toBeVisible();
  });
}

test('full search continues when the first page fits entirely in the viewport', async ({page}) => {
  await page.setViewportSize({width: 1280, height: 2400});
  const filters = await mockSearch(page, 2);
  await page.goto('/q/?q=routing');
  await expect(page.locator('main article')).toHaveCount(30);
  expect(filters).toHaveLength(2);
});

test('full search keeps earlier results and retries the failed page', async ({page}) => {
  await mockSearch(page, 2);
  let rejectPage = true;
  await page.route(/https:\/\/[^/]+\.algolia(?:\.net|net\.com)\//, async route => {
    const {requests: [request]} = route.request().postDataJSON();
    const params = typeof request.params === 'string' ? Object.fromEntries(new URLSearchParams(request.params)) : request;
    if (rejectPage && Number(params.page) === 1) {
      await route.fulfill({status: 403, json: {message: 'Search unavailable'}});
    } else {
      await route.fallback();
    }
  });
  await page.goto('/q/?q=routing');
  const hits = page.locator('main article');
  await expect(hits).toHaveCount(15);
  await page.locator('[class*="loader_"]').scrollIntoViewIfNeeded();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(hits).toHaveCount(15);
  rejectPage = false;
  await page.getByRole('button', {name: '다시 시도'}).click();
  await expect(hits).toHaveCount(30);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

for (const first of ['obsolete', 'routing']) {
  test(`full search ignores a delayed failure after replacing ${first} with routing`, async ({page}) => {
    // Algolia가 첫 요청을 취소하기 전에 두 검색의 입력 대기 시간만 진행한다.
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 60_000);
    await mockSearch(page);
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    await page.route(/https:\/\/[^/]+\.algolia(?:\.net|net\.com)\//, async route => {
      await gate;
      await route.fulfill({status: 403, json: {message: 'Search unavailable'}});
    }, {times: 1});
    const pending = page.waitForRequest(request => request.postData()?.includes(first) === true);
    await page.goto(`/q/?q=${first}`);
    await page.clock.runFor(400);
    await pending;
    const input = page.getByRole('searchbox');
    if (first === 'routing') await input.clear();
    await input.fill('routing');
    await page.clock.runFor(400);
    await expect(page.locator('main article')).toHaveCount(1);
    const failed = page.waitForResponse(response => response.status() === 403);
    release();
    await (await failed).finished();
    await expect(page.locator('main article')).toHaveCount(1);
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
}

test('full search debounces typing and searches once when restoring a saved version', async ({page}) => {
  const filters = await mockSearch(page);
  await page.goto('/q/');
  await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
  await page.locator('input[name="q"]').pressSequentially('routing', {delay: 30});
  await expect(page.locator(`main article a[href="${routing('php', stable)}"]`)).toBeVisible();
  await page.waitForTimeout(400);
  expect(filters).toHaveLength(1);

  await page.locator(versionSelect).selectOption('11.x');
  await expect(page.locator('main article a[href="/php/docs/11.x/routing/"]')).toBeVisible();
  filters.length = 0;
  await page.reload();
  await expect(page.locator(versionSelect)).toHaveValue('11.x');
  await expect(page.locator('main article a[href="/php/docs/11.x/routing/"]')).toBeVisible();
  await page.waitForTimeout(400);
  expect(filters).toHaveLength(1);
});

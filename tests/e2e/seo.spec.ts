import {test, expect} from '@playwright/test';
import {load} from 'cheerio';
import versions from '../../content/versions/php.json';
import {docsPath, docsPathForVersion, latestDocsVersion as stable} from './utils/docs-version';

const host = 'https://laravel.chanhyung.kim';

for (const {locale, prefix, siteName, language} of [
  {locale: 'ko', prefix: '', siteName: '라라벨 한국어 문서', language: '한국어 문서'},
  {locale: 'ja', prefix: '/ja', siteName: 'ララベル 日本語ドキュメント', language: '日本語ドキュメント'},
]) {
  test(`${locale} home uses localized site metadata`, async ({page}) => {
    await page.goto(`${prefix}/`);
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute('content', siteName);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${host}${prefix}/img/laravel-home.png`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`^${host}${prefix}/?$`));
    const structured = await page.locator('script[type="application/ld+json"]').evaluateAll((nodes) =>
      nodes.map((node) => JSON.parse(node.textContent ?? '{}')));
    expect(structured).toEqual(locale === 'ko' ? [{
      '@context': 'https://schema.org', '@type': 'WebSite', name: siteName,
      alternateName: '라라벨 한국어 문서', url: `${host}/`,
    }] : []);
    const documentation = page.locator(`main a[href="${prefix}${docsPath()}"], main a[href="${prefix}${docsPath()}/"]`).first();
    await expect(documentation).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
    await page.evaluate(() => Reflect.set(window, '__schemaNavigationMarker', true));
    await page.locator('.navbar').getByRole('link', {name: 'Docs', exact: true}).click();
    const schemaTypes = () => page.locator('head script[type="application/ld+json"]').evaluateAll(nodes =>
      nodes.map(node => JSON.parse(node.textContent!)['@type']));
    await expect.poll(schemaTypes).toEqual(['BreadcrumbList']);
    await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute('content', siteName);
    expect(await page.evaluate(() => Reflect.get(window, '__schemaNavigationMarker'))).toBe(true);
    await page.goBack();
    await expect.poll(schemaTypes).toEqual(locale === 'ko' ? ['WebSite'] : []);
    await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute('content', siteName);
  });

  for (const version of [...new Set([stable, versions.at(-1)!, 'master'])]) {
    test(`${locale} ${version} document metadata survives client navigation`, async ({page}) => {
      await page.goto(`${prefix}${docsPathForVersion(version, 'routing')}/`);
      const brand = locale === 'ko' ? '라라벨' : 'ララベル';
      const topic = locale === 'ko' ? '라우팅 (Routing)' : 'ルーティング';
      const title = `${topic} — ${brand} ${version} ${language}`;
      await expect(page).toHaveTitle(title);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1')).toHaveText('Routing');
      for (const selector of ['meta[property="og:title"]', 'meta[name="twitter:title"]']) {
        await expect(page.locator(selector)).toHaveAttribute('content', `${topic} — ${brand} PHP ${version} ${language}`);
      }
      await expect(page.locator('link[type="text/markdown"]')).toHaveAttribute('href', `${host}${prefix}/php/docs/${version}/routing.md`);
      const description = await page.locator('meta[name="description"]').getAttribute('content');
      expect(description).toMatch(locale === 'ko' ? /[가-힣]/ : /[ぁ-んァ-ン一-龠]/);
      expect(description).not.toMatch(/^[-*]|Introduction/);
      expect(description).toContain(brand);
      await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', description!);
      await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute('content', siteName);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${host}${prefix}${docsPathForVersion(version, 'routing')}/`);
      await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
      await page.evaluate(() => Reflect.set(window, '__seoNavigationMarker', true));
      await page.locator(`.theme-doc-markdown a[href^="${prefix}${docsPathForVersion(version, 'eloquent')}"][href$="#soft-deleting"]`).first().click();
      const destinationTopic = locale === 'ko' ? 'Eloquent ORM 시작하기' : 'Eloquent ORM 入門';
      const destinationTitle = `${destinationTopic} — ${brand} ${version} ${language}`;
      await expect(page).toHaveTitle(destinationTitle);
      expect(await page.evaluate(() => Reflect.get(window, '__seoNavigationMarker'))).toBe(true);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1')).toHaveText('Eloquent: Getting Started');
      for (const selector of ['meta[property="og:title"]', 'meta[name="twitter:title"]']) {
        await expect(page.locator(selector)).toHaveAttribute('content', `${destinationTopic} — ${brand} PHP ${version} ${language}`);
      }
      await expect(page.locator('link[type="text/markdown"]')).toHaveAttribute('href', `${host}${prefix}/php/docs/${version}/eloquent.md`);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${host}${prefix}${docsPathForVersion(version, 'eloquent')}/`);
      await expect(page.locator('meta[name="description"]')).not.toHaveAttribute('content', description!);
      const destinationDescription = await page.locator('meta[name="description"]').getAttribute('content');
      expect(destinationDescription).toContain('Eloquent');
      expect(destinationDescription).toMatch(locale === 'ko' ? /[가-힣]/ : /[ぁ-んァ-ン一-龠]/);
      await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', destinationDescription!);
      await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute('content', siteName);
    });
  }

  test(`${locale} static 404 response excludes the error page from search`, async ({request}) => {
    const response = await request.get(`${prefix}/404.html`);
    expect(response.status()).toBe(200);
    const $ = load(await response.text());
    expect($('html').attr('lang')).toBe(locale);
    expect($('head meta[name="robots"]').attr('content')).toBe('noindex, follow');
    expect($('head link[rel="canonical"], head link[hreflang], head meta[property="og:url"]')).toHaveLength(0);
  });

  test(`${locale} query page is noindex while search documentation remains indexable`, async ({page}) => {
    await page.goto(`${prefix}/q/?q=routing`);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
    await page.goto(`${prefix}${docsPath('search')}/`);
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
    await expect(page.locator('h1')).toHaveCount(1);
  });
}

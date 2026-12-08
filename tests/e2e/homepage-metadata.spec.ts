import {test, expect} from '@playwright/test';

const siteUrl = 'https://laravel.chanhyung.kim';

for (const {locale, prefix, language, heroTitle, docsLabel} of [
  {
    locale: 'ko', prefix: '', language: '한국어 문서',
    heroTitle: 'Laravel로 애플리케이션을 만들고 더 큰 규모로 확장하세요.',
    docsLabel: '문서 읽기',
  },
  {
    locale: 'ja', prefix: '/ja', language: '日本語ドキュメント',
    heroTitle: 'Laravelで、大きく育つアプリケーションをつくる。',
    docsLabel: 'ドキュメントを読む',
  },
]) {
  test(`${locale} home metadata describes the localized documentation and preserves the official Hero`, async ({page}) => {
    await page.goto(`${prefix}/`);
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    const title = locale === 'ko' ? '라라벨 한국어 문서' : 'ララベル日本語ドキュメント';
    await expect(page.locator('head title')).toHaveCount(1);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('h1')).toHaveText(heroTitle);
    const description = page.locator('meta[name="description"]');
    await expect(description).not.toHaveAttribute('content', /비공식|非公式/);
    const descriptionText = await description.getAttribute('content');
    expect(descriptionText).toContain(language);
    expect(descriptionText).toContain(locale === 'ko' ? '라라벨' : 'ララベル');
    expect(descriptionText).not.toMatch(/[（(]Laravel[)）]/);
    expect(descriptionText).not.toMatch(/\{(?:versionRange|versions)\}|\b(?:\d+\.x|master)\b/);
    for (const selector of ['meta[property="og:title"]', 'meta[name="twitter:title"]']) {
      await expect(page.locator(selector)).toHaveAttribute('content', title);
    }
    for (const selector of ['meta[property="og:description"]', 'meta[name="twitter:description"]']) {
      await expect(page.locator(selector)).toHaveAttribute('content', descriptionText!);
    }
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${siteUrl}${prefix}/`);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', `${siteUrl}${prefix}/`);
    for (const selector of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
      await expect(page.locator(selector)).toHaveAttribute('content', `${siteUrl}${prefix}/img/laravel-home.png`);
    }
    const docsLink = page.locator('.lh-product').nth(1).locator('.lh-product-link');
    await expect(docsLink).toHaveText(docsLabel);
    await expect(docsLink).toHaveAttribute('href', new RegExp(`^${prefix}/php/docs/installation/?$`));
    await docsLink.click();
    await expect(page).toHaveURL(new RegExp(`${prefix}/php/docs/installation/?$`));
    await expect(page.locator('article')).toBeVisible();
    await page.goBack();
    await expect(page.locator('head title')).toHaveCount(1);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', descriptionText!);
    await expect(page.locator('h1')).toHaveText(heroTitle);
  });
}

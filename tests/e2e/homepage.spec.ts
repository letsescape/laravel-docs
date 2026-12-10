import {test, expect} from '@playwright/test';
import koreanHomepage from '../../src/i18n/ko/homepage.json';
import japaneseHomepage from '../../src/i18n/ja/homepage.json';
import koreanArticles from '../../src/generated/ko/articles.json';
import japaneseArticles from '../../src/generated/ja/articles.json';
import koreanEvents from '../../src/generated/ko/events.json';
import japaneseEvents from '../../src/generated/ja/events.json';
import koreanJobs from '../../src/generated/ko/jobs.json';
import japaneseJobs from '../../src/generated/ja/jobs.json';

for (const {locale, prefix, hero, content} of [
  {locale: 'ko', prefix: '', hero: 'Laravel로 애플리케이션을 만들고 더 큰 규모로 확장하세요.', content: {...koreanHomepage, articles: koreanArticles, events: koreanEvents, jobs: koreanJobs}},
  {locale: 'ja', prefix: '/ja', hero: 'Laravelで、大きく育つアプリケーションをつくる。', content: {...japaneseHomepage, articles: japaneseArticles, events: japaneseEvents, jobs: japaneseJobs}},
]) {
  test(`${locale} home links to localized products and official service pages`, async ({page}) => {
    await page.goto(`${prefix}/`);
    const home = page.locator('.lh-home');
    await expect(home.getByRole('heading', {level: 1})).toHaveText(hero);
    const products = home.locator('.lh-product');
    await expect(products).toHaveCount(4);
    await expect(home.getByRole('region', {name: /Laravel 고객사|導入企業|스폰서|スポンサー/})).toHaveCount(0);
    await expect(home.locator('a[href*="/sponsor"]')).toHaveCount(0);
    for (const [index, name] of ['cloud', 'php', 'rust', 'go'].entries()) {
      const product = products.nth(index);
      await expect(product.locator('.lh-product-body')).toHaveAttribute('href', name === 'cloud' ? 'https://laravel.com/cloud' : new RegExp(`^${prefix}/${name}/?$`));
      const docs = await product.locator('.lh-product-link').getAttribute('href');
      if (name === 'cloud') expect(docs).toBe('https://cloud.laravel.com');
      else expect(docs).toMatch(new RegExp(`^(?:${prefix}|https://laravel\\.com)/${name}/docs/installation/?$`));
    }
    await expect(home.locator('.lh-intro a[href$="/inertia"], .lh-intro a[href$="/inertia/"]')).toHaveAttribute('href', new RegExp(`^${prefix}/inertia/?$`));
    await expect(home.locator('#announce-title strong')).toHaveText(content.announcement.title);
    const articles = [...content.articles].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, 3);
    const events = [...content.events].sort((a, b) => a.date.localeCompare(b.date));
    for (const [selector, entries] of [
      ['.lh-articles', articles],
      ['.lh-events', events],
      ['.lh-jobs', content.jobs],
    ] as const) {
      const links = home.locator(selector).getByRole('link');
      await expect(links).toHaveCount(entries.length);
      for (const [index, entry] of entries.entries()) {
        await expect(links.nth(index)).toHaveAttribute('href', entry.url);
        await expect(links.nth(index)).toContainText(entry.title);
      }
    }
    for (const [index, article] of articles.entries()) {
      const card = home.locator('.lh-articles li').nth(index);
      await expect(card.locator('time')).toHaveAttribute('datetime', article.publishedAt);
      await expect(card.locator('time')).toHaveText(article.publishedAt.slice(0, 10));
      await expect(card).toContainText(article.author);
    }
    for (const [index, event] of events.entries()) {
      const row = home.locator('.lh-events li').nth(index);
      await expect(row.locator('time')).toHaveAttribute('datetime', event.date);
      await expect(row).toContainText(event.location);
      await expect(row).toContainText(event.format);
    }
    for (const width of [390, 640, 767, 960, 1280]) {
      await page.setViewportSize({width, height: 844});
      for (const [index, job] of content.jobs.entries()) {
        if (!job.region) continue;
        const region = home.locator('.lh-jobs li').nth(index).locator('.lh-job-region');
        await expect(region).toBeVisible();
        await expect(region).toHaveText(job.region);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  });

  test(`${locale} home aligns the introduction and product grid at their responsive breakpoints`, async ({page}) => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.goto(`${prefix}/`);
    for (const [width, left, columns, artHeight] of [
      [390, 24, 1, 240], [640, 24, 1, 240], [767, 24, 1, 240],
      [768, 48, 2, 240], [960, 48, 2, 240], [1024, 97, 2, 240],
      [1279, 97, 2, 240], [1280, 97, 4, 308], [1440, 113, 4, 308],
    ]) {
      await page.setViewportSize({width, height: 932});
      const hero = page.locator('#about');
      const title = await hero.locator('h1').boundingBox();
      expect(title?.x, `${width}px`).toBe(left);
      expect(title?.y, `${width}px`).toBe(width < 768 ? 144 : 264);
      const products = page.locator('.lh-products');
      expect(await products.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(columns);
      expect((await products.locator('.product-figure').first().boundingBox())?.height).toBe(artHeight);
      if (width === 960) expect((await products.boundingBox())?.y).toBe(892);
      await expect(page.locator('.lh-section-nav')).toBeVisible({visible: width >= 1280});
    }
    const content = page.locator('.lh-intro-inner');
    await expect(content).toHaveCSS('animation-name', 'none');
    await page.emulateMedia({reducedMotion: 'no-preference'});
    const entrance = await content.evaluate(el => {
      const [animation] = el.getAnimations();
      return animation?.effect instanceof KeyframeEffect ?
        {duration: animation.effect.getTiming().duration, frames: animation.effect.getKeyframes()
          .map(({offset, computedOffset, easing, composite, ...properties}) => Object.keys(properties))} : null;
    });
    expect(entrance).toEqual({duration: 1000, frames: [['transform'], ['transform']]});
  });

  test(`${locale} desktop section navigation and cloud feature previews`, async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await page.goto(`${prefix}/`);
    await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
    const nav = page.locator('.lh-section-nav');
    await expect(nav.locator('a')).toHaveCount(5);
    await nav.locator('a[href="#writing"]').click();
    await expect(page).toHaveURL(/#writing$/);
    await expect(nav.locator('a[href="#writing"]')).toHaveAttribute('aria-current', 'location');
    await nav.locator('a[href="#cloud"]').click();
    await page.locator('.lh-cloud-features li a').nth(4).focus();
    await expect(page.locator('.lh-cloud-preview')).toContainText('6 workers');
    await expect(page.locator('.lh-cloud-preview')).toContainText('FIG.05');
  });

  test(`${locale} mobile sections scroll inside the page without horizontal overflow`, async ({page}) => {
    await page.goto(`${prefix}/`);
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({width, height: 844});
      for (const size of [16, 32]) {
        const dimensions = await page.locator('.lh-home').evaluate(async (main, font) => {
          document.documentElement.style.fontSize = `${font}px`;
          await document.fonts.ready;
          return {width: main.clientWidth, scroll: main.scrollWidth};
        }, size);
        expect(dimensions.scroll, `${width}px viewport, ${size}px text`).toBeLessThanOrEqual(dimensions.width + 2);
      }
    }
    await page.setViewportSize({width: 390, height: 844});
    await page.evaluate(() => { document.documentElement.style.fontSize = '16px'; });
    const rails = ['.lh-cloud-features ul'];
    if (content.articles.length > 1) rails.push('.lh-articles');
    for (const selector of rails) {
      const rail = page.locator(selector);
      const position = await rail.evaluate(element => {
        element.scrollLeft = element.scrollWidth;
        return element.scrollLeft;
      });
      expect(position).toBeGreaterThan(0);
    }
    await expect(page.locator('.lh-section-nav')).toBeHidden();
  });
}

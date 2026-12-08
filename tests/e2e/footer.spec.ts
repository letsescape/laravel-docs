import {test, expect} from '@playwright/test';
import {docsPath} from './utils/docs-version';

const officialLinks = [
  'https://laravel.com/cloud', 'https://forge.laravel.com', 'https://nightwatch.laravel.com',
  'https://laravel.com/blog', 'https://laravel.com/community', 'https://laravel.com/partners',
  'https://laravel.com/team#positions', 'https://laravel.com/team', 'https://laravel.com/legal',
  'https://trust.laravel.com', 'https://status.laravel.com', 'https://laravel.com',
];
const communityLinks = [
  'https://laravel.kr', 'https://php64.net', 'https://open.kakao.com/o/g3dWlf0',
  'https://discord.gg/WUMhVr85cv',
];

for (const {lang, prefix, columns} of [
  {lang: 'ko', prefix: '', columns: ['제품', '프레임워크', '회사', '커뮤니티']},
  {lang: 'ja', prefix: '/ja', columns: ['製品', 'フレームワーク', '会社', 'コミュニティ']},
]) {
  for (const route of ['/', '/rust/', docsPath('routing')]) {
    test(`${lang} ${route} footer has localized framework links, official destinations and translation credit`, async ({page}) => {
      await page.goto(prefix + route);
      const footer = page.getByRole('contentinfo');
      await expect(footer.getByRole('heading', {level: 2})).toHaveText(columns);
      const links = await footer.getByRole('link').evaluateAll(nodes => nodes.map(a => a.getAttribute('href')));
      const expected = [
        prefix + '/', ...['rust', 'go', 'php', 'inertia'].map(id => prefix + '/' + id + '/'),
        ...officialLinks, ...communityLinks, 'https://github.com/letsescape/laravel-docs',
        'https://linkedin.chanhyung.kim/', 'https://git.chanhyung.kim/',
      ];
      expect(links.sort()).toEqual(expected.sort());
      const community = footer.locator('section').filter({has: page.getByRole('heading', {name: columns[3], exact: true})});
      await expect(community.locator('.site-footer-note')).toHaveText(lang === 'ko' ? '개인 비공식 번역' : '個人による非公式翻訳');
    });
  }

  for (const route of ['/', docsPath('facades')]) {
    for (const theme of ['dark', 'light'] as const) {
      test(`${lang} ${route} ${theme} footer fits narrow and enlarged layouts`, async ({page}) => {
        await page.emulateMedia({colorScheme: theme});
        await page.goto(prefix + route);
        const footer = page.getByRole('contentinfo');
        for (const [width, fontSize] of [[320, 32], [800, 16], [900, 16], [996, 16], [1000, 16], [1080, 32], [1280, 32]]) {
          await page.setViewportSize({width, height: 900});
          await page.evaluate(async size => { document.documentElement.style.fontSize = size + 'px'; await document.fonts.ready; }, fontSize);
          const outside = await footer.evaluate(node => [...node.querySelectorAll('a, h2, p')].filter(el => {
            const r = el.getBoundingClientRect();
            return r.left < -1 || r.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0;
          }).map(el => el.textContent));
          expect(outside, `${width}px ${fontSize}px font`).toEqual([]);
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
          const social = footer.locator('.site-footer-social');
          const colors = await social.locator('svg').evaluateAll(icons => icons.map(icon => ({
            fill: getComputedStyle(icon).fill, color: getComputedStyle(icon).color,
          })));
          for (const {fill, color} of colors) expect(fill).toBe(color);
          const right = await social.evaluate(node => node.getBoundingClientRect().right);
          const bottomRight = await footer.locator('.site-footer-bottom').evaluate(node => node.getBoundingClientRect().right);
          expect(right).toBeCloseTo(bottomRight, 0);
        }
      });
    }
  }
}

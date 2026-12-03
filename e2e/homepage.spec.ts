import {test, expect, type Page} from '@playwright/test';
import {latestDocsPathPattern} from './utils/docs-version';

// 로컬 사이트 대상 테스트(`playwright.config.ts`의 `baseURL` 사용)

// 도우미: 가로 스크롤이 없는지 검증
async function expectNoHorizontalScroll(page: Page, maxWidth: number) {
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(maxWidth + 2);
}

for (const locale of ['ko', 'ja']) {
  test(`${locale} homepage code can scroll to the end of long lines`, async ({page}) => {
    await page.goto(locale === 'ko' ? '/' : '/ja/');
    await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
    await page.getByRole('button', {name: 'AI SDK', exact: true}).click();
    await page.getByRole('tab', {name: 'SalesCoach.php', exact: true}).click();
    const panel = page.getByRole('tabpanel', {name: 'SalesCoach.php', exact: true});

    for (const width of [390, 768, 997, 1024, 1280, 1920]) {
      for (const fontSize of [16, 32]) {
        await page.setViewportSize({width, height: 900});
        await page.evaluate(async (size) => {
          document.documentElement.style.fontSize = `${size}px`;
          await document.fonts.ready;
        }, fontSize);
        const layout = await panel.evaluate((element) => {
          element.scrollLeft = element.scrollWidth;
          const box = element.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(element.querySelector('code')!);
          return {
            left: box.left,
            right: box.right,
            textRight: range.getBoundingClientRect().right,
          };
        });
        const context = `${locale}, ${width}px viewport, ${fontSize}px text`;
        expect(layout.left, context).toBeGreaterThanOrEqual(0);
        expect(layout.right, context).toBeLessThanOrEqual(width + 1);
        expect(layout.textRight, context).toBeGreaterThan(layout.left);
        expect(layout.textRight, context).toBeLessThanOrEqual(layout.right + 1);
        await expectNoHorizontalScroll(page, width);
      }
    }
  });
}

test('Korean homepage text keeps words together when wrapping', async ({page}) => {
  await page.goto('/');
  const subtitle = page.locator('.hero-subtitle');
  await expect(subtitle).toBeVisible();
  for (const width of [1280, 1440, 768, 390, 320]) {
    for (const fontSize of [16, 32]) {
      await page.setViewportSize({width, height: 900});
      await page.evaluate(async (size) => {
        document.documentElement.style.fontSize = `${size}px`;
        await document.fonts.ready;
      }, fontSize);
      const text = page.locator('.homepage h1, .homepage h2, .homepage h3, .homepage p');
      const layouts = await text.evaluateAll((elements, size) => elements.map((element) => {
        // 확대된 제목의 긴 단어는 가로 넘침을 막는 줄바꿈을 허용합니다.
        const checkWordSplits = size === 16 || element.matches('.hero-subtitle');
        const splitWords: string[] = [];
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          for (const match of walker.currentNode.textContent!.matchAll(/\S+/g)) {
            const range = document.createRange();
            range.setStart(walker.currentNode, match.index!);
            range.setEnd(walker.currentNode, match.index! + match[0].length);
            if (range.getClientRects().length > 1) splitWords.push(match[0]);
          }
        }
        return {text: element.textContent, splitWords, checkWordSplits, fits: element.scrollWidth <= element.clientWidth};
      }), fontSize);
      expect(layouts.filter(({splitWords, checkWordSplits, fits}) => (checkWordSplits && splitWords.length > 0) || !fits), `${width}px viewport, ${fontSize}px text`).toEqual([]);
    }
  }
});

for (const width of [320, 360, 390, 430, 431, 639, 640, 767, 768, 769, 820, 941, 1024, 1280, 1440, 1920]) {
  test(`Japanese hero keeps the stack phrase on one line at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await page.goto('/ja/');
    await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
    await page.evaluate(() => document.fonts.ready);

    const phrases = await page.locator('.hero-h1').evaluate((heading) => {
      const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
      const results: {text: string; lines: number}[] = [];
      let node: Node | null;
      while ((node = walker.nextNode())) {
        if (!node.textContent?.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        results.push({
          text: node.textContent,
          lines: new Set(Array.from(range.getClientRects(), (rect) => rect.top)).size,
        });
      }
      return results;
    });

    expect(phrases.map(({text}) => text)).toEqual([
      'Artisanとエージェントのための',
      '無駄のないスタック。',
    ]);
    expect(phrases[0].lines).toBeGreaterThan(0);
    expect(phrases[0].lines).toBeLessThanOrEqual(width < 768 ? 2 : 1);
    expect(phrases[1].lines).toBe(1);
    const box = await page.locator('.hero-h1').boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    await expectNoHorizontalScroll(page, width);
  });
}

// =============================================================================
// 데스크톱 (1280px)
// =============================================================================
test.describe('Homepage — Desktop (1280px)', () => {
  test.use({viewport: {width: 1280, height: 800}});

  test.beforeEach(async ({page}) => {
    await page.goto('/');
  });

  test('H-1: 메인 헤드라인', async ({page}) => {
    const h1 = page.getByRole('heading', {level: 1});
    await expect(h1).toContainText('Artisan과 에이전트를 위한');
  });

  test('H-2: 서브 텍스트', async ({page}) => {
    await expect(page.getByText('놀라울 만큼 빠르게')).toBeVisible();
  });

  test('H-3: View framework docs 버튼', async ({page}) => {
    const link = page.locator('.hero-btn-secondary, .hero-btn-primary').first();
    await expect(link).toBeVisible();
  });

  test('H-4: 내부 문서 링크는 최신 안정 버전으로 연결', async ({page}) => {
    const docsLinks = await page
      .locator('.homepage a[href^="/php/docs/"], .hp-footer a[href^="/php/docs/"], .nav-dropdowns-wrapper a[href^="/php/docs/"]')
      .evaluateAll((links) =>
        links
          .map((link) => link.getAttribute('href'))
          .filter((href): href is string => href !== null),
      );

    expect(docsLinks.length).toBeGreaterThan(0);
    for (const href of docsLinks) {
      expect(href).toMatch(latestDocsPathPattern);
    }
  });

  test('AF-1: AI Framework 섹션 헤딩', async ({page}) => {
    await expect(page.getByRole('heading', {level: 2, name: /웹 앱을 출시하세요/})).toBeVisible();
  });

  test('FD-1: 프레임워크 상세 헤딩', async ({page}) => {
    await expect(page.getByRole('heading', {level: 3, name: /에이전트를 위한 프레임워크/})).toBeVisible();
  });

  test('FD-4: 코드 카테고리 탭', async ({page}) => {
    for (const cat of ['Auth', 'AI SDK', 'ORM']) {
      await expect(page.getByRole('button', {name: cat, exact: true})).toBeAttached();
    }
  });

  test('CL-1: Laravel Cloud 섹션', async ({page}) => {
    await expect(page.getByRole('heading', {level: 3, name: /Laravel Cloud로 로컬에서 라이브까지/})).toBeVisible();
  });

  test('NW-1: Nightwatch 섹션', async ({page}) => {
    await expect(page.getByRole('heading', {level: 3, name: /Nightwatch로 이슈를 모니터링/})).toBeVisible();
  });

  test('FE-1: Frontend 섹션', async ({page}) => {
    await expect(page.getByRole('heading', {level: 3, name: /어떤 프런트엔드와도/})).toBeVisible();
  });

  test('CT-1: CTA 섹션', async ({page}) => {
    await expect(page.getByRole('heading', {level: 2, name: /한계 없이 만들어 보세요/})).toBeVisible();
  });

  test('E-1: Events 섹션', async ({page}) => {
    await expect(page.getByRole('heading', {level: 2, name: /이벤트.*만나요/})).toBeVisible();
  });

  test('FT-1: 푸터', async ({page}) => {
    await expect(page.locator('.hp-footer')).toBeVisible();
  });

  test('FT-2: 푸터 컬럼', async ({page}) => {
    for (const col of ['Products', 'Packages', 'Resources', 'Partners']) {
      await expect(page.locator('.hp-footer').getByText(col).first()).toBeAttached();
    }
  });

  test('FT-3: 푸터 내부 링크는 존재하는 로컬 경로만 사용', async ({page}) => {
    const hrefs = await page
      .locator('.hp-footer a[href^="/"]')
      .evaluateAll((links) =>
        [
          ...new Set(
            links
              .map((link) => link.getAttribute('href'))
              .filter((href): href is string => href !== null),
          ),
        ],
      );

    const failures: string[] = [];
    for (const href of hrefs) {
      const response = await page.request.get(href);
      if (!response.ok()) {
        failures.push(`${href} -> ${response.status()}`);
      }
    }

    expect(failures).toEqual([]);
  });
});

// =============================================================================
// 태블릿 (768px)
// =============================================================================
test.describe('Homepage — Tablet (768px)', () => {
  test.use({viewport: {width: 768, height: 1024}});

  test.beforeEach(async ({page}) => {
    await page.goto('/');
  });

  test('HR-1: 가로 스크롤 없음', async ({page}) => {
    await expectNoHorizontalScroll(page, 768);
  });

  test('HR-2: 히어로 텍스트 표시', async ({page}) => {
    await expect(page.getByRole('heading', {level: 1})).toBeVisible();
  });
});

// =============================================================================
// 모바일 (430px)
// =============================================================================
test.describe('Homepage — Mobile (430px)', () => {
  test.use({viewport: {width: 430, height: 932}});

  test.beforeEach(async ({page}) => {
    await page.goto('/');
  });

  test('HR-3: 히어로 텍스트 오버플로우 없음', async ({page}) => {
    const h1 = page.getByRole('heading', {level: 1});
    await expect(h1).toBeVisible();
    const box = await h1.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(430);
  });

  test('HR-4: CTA 버튼 표시', async ({page}) => {
    await expect(page.locator('.hero-btn-secondary, .hero-btn-primary').first()).toBeVisible();
  });

  test('HR-5: 가로 스크롤 없음', async ({page}) => {
    await expectNoHorizontalScroll(page, 430);
  });
});

import {expect, test} from '@playwright/test';

test('product illustrations react to pointer entry and exit', async ({page}) => {
  await page.setViewportSize({width: 960, height: 932});
  await page.goto('/');
  const products = page.locator('.lh-products');
  const card = (product: string) => products.locator(`.lh-product-body:has(.product-figure--${product})`);
  const cloud = card('cloud');
  const php = card('php');
  const night = php.locator('.lh-window-compact .lh-window-night');
  const rust = card('rust');
  const pin = rust.locator('.rg-pin').first();
  const go = card('go');
  const track = go.locator('.rg-queues > g');

  await expect(night).toHaveCSS('opacity', '0');
  await cloud.hover();
  const slab = cloud.locator('.lh-cloud-slab').first();
  await expect.poll(() => slab.evaluate(node => getComputedStyle(node).transform)).not.toBe('none');
  await php.hover();
  await expect(night).toHaveCSS('opacity', '1');
  await rust.hover();
  await expect(night).toHaveCSS('opacity', '0');
  await expect(pin).toHaveCSS('opacity', '1');
  await go.hover();
  await expect(pin).toHaveCSS('opacity', '0');
  const first = await track.getAttribute('transform');
  await expect.poll(() => track.getAttribute('transform')).not.toBe(first);
});

test('product illustrations respect the reduced motion preference', async ({page}) => {
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.setViewportSize({width: 1440, height: 900});
  await page.goto('/ja/');
  const cloud = page.locator('.lh-product-body:has(.product-figure--cloud)');
  await cloud.hover();
  await expect(cloud.locator('.lh-cloud-slab').first()).toHaveCSS('animation-name', 'none');
  await expect(cloud.locator('.lh-meridian').first()).toHaveCSS('animation-name', 'none');
  const php = page.locator('.lh-product-body:has(.product-figure--php)');
  await php.hover();
  const night = php.locator('.lh-window-tall .lh-window-night');
  await expect(night).toHaveCSS('opacity', '1');
  await expect(night).toHaveCSS('transition-duration', '0s');
});

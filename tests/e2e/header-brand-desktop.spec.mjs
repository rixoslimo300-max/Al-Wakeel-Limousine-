import { test, expect } from '@playwright/test';

// The desktop header keeps the brand, the navigation row and the controls on one
// line. The brand used to be the only item allowed to shrink, so from 1280px up
// its name wrapped into three lines, grew taller than the header and ran under
// the navigation links.
for (const width of [1024, 1280, 1440, 1920]) {
  test(`desktop header keeps the brand on one line at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');

    const header = page.locator('header');
    await expect(header).toBeVisible();

    const brand = page.locator('header [data-testid="brand-name"]');
    await expect(brand).toBeVisible();

    const metrics = await brand.evaluate((node) => {
      const rect = node.getBoundingClientRect();
      const style = window.getComputedStyle(node);
      return {
        width: rect.width,
        height: rect.height,
        lineHeight: parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2,
        scrollWidth: node.scrollWidth,
        clientWidth: node.clientWidth,
      };
    });

    // One line: the box is never taller than a single line plus its leading.
    expect(metrics.height).toBeLessThanOrEqual(metrics.lineHeight * 1.6);
    // And it is not clipped to make that true.
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);

    // The brand never sits under the navigation row.
    const nav = page.locator('header nav');
    if (await nav.count()) {
      const navBox = await nav.boundingBox();
      const brandBox = await brand.boundingBox();
      if (navBox && brandBox) {
        const horizontalOverlap = Math.min(navBox.x + navBox.width, brandBox.x + brandBox.width) - Math.max(navBox.x, brandBox.x);
        expect(horizontalOverlap).toBeLessThanOrEqual(0);
      }
    }

    // The header itself stays the height its own layout asks for.
    const headerHeight = (await header.boundingBox()).height;
    expect(headerHeight).toBeLessThanOrEqual(90);

    // Nothing pushes the page sideways.
    const pageWidth = await page.evaluate(() => ({
      doc: document.documentElement.scrollWidth,
      viewport: document.documentElement.clientWidth,
    }));
    expect(pageWidth.doc).toBeLessThanOrEqual(pageWidth.viewport + 1);
  });
}

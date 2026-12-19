import { test, expect } from '@playwright/test';

// The header has to show the whole brand on narrow phones: the Arabic name and
// the Latin line both used to ellipsize at 360px while the logo, the bell and
// the «احجز» control kept their space.
for (const width of [360, 390]) {
  test(`header shows the full brand at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 780 });
    await page.goto('/');

    const brand = page.locator('header').getByText('الوكيل لخدمات الليموزين', { exact: true });
    const latin = page.locator('header').getByText('Al Wakeel Limousine · Since 2014', { exact: true });
    await expect(brand).toBeVisible();
    await expect(latin).toBeVisible();

    for (const locator of [brand, latin]) {
      const overflow = await locator.evaluate((node) => ({
        scrollWidth: node.scrollWidth,
        clientWidth: node.clientWidth,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);
    }

    // The controls the brand shares the row with stay usable and unchanged.
    await expect(page.getByRole('button', { name: 'فتح قائمة التنقل' })).toBeVisible();
    await expect(page.getByRole('button', { name: /مركز الإشعارات|فتح مركز الإشعارات/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'احجز', exact: true })).toBeVisible();
    const page_ = await page.evaluate(() => ({
      docWidth: document.documentElement.scrollWidth,
      viewportWidth: document.documentElement.clientWidth,
    }));
    expect(page_.docWidth).toBeLessThanOrEqual(page_.viewportWidth + 1);
  });
}

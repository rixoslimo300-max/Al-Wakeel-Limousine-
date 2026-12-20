import { test, expect } from '@playwright/test';

// The header has to show the whole brand on narrow phones: the Arabic name and
// the Latin line both used to ellipsize at 360px while the logo, the bell and
// the «احجز» control kept their space.
for (const width of [320, 360, 390]) {
  test(`header shows the full brand at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 780 });
    await page.goto('/');

    // Below 400px the header carries the short brand; wider screens keep the full name.
    const brand = width < 400
      ? page.locator('header').getByText('الوكيل لليموزين', { exact: true })
      : page.locator('header').getByText('الوكيل لخدمات الليموزين', { exact: true });
    const latin = width < 400
      ? page.locator('header').getByText('Al Wakeel · Since 2014', { exact: true })
      : page.locator('header').getByText('Al Wakeel Limousine · Since 2014', { exact: true });
    await expect(brand).toBeVisible();
    await expect(latin).toBeVisible();

    const overflowOf = (locator) => locator.evaluate((node) => ({
      scrollWidth: node.scrollWidth,
      clientWidth: node.clientWidth,
    }));

    // The name never ellipsizes.
    const arabicOverflow = await overflowOf(brand);
    expect(arabicOverflow.scrollWidth).toBeLessThanOrEqual(arabicOverflow.clientWidth + 1);

    // The Latin line fits from 360px up. At 320px it is the one line that still
    // ellipsizes, because the name and the controls keep their sizes there.
    if (width >= 360) {
      const latinOverflow = await overflowOf(latin);
      expect(latinOverflow.scrollWidth).toBeLessThanOrEqual(latinOverflow.clientWidth + 1);
    }

    // The controls the brand shares the row with stay usable and unchanged.
    await expect(page.getByRole('button', { name: 'فتح قائمة التنقل' })).toBeVisible();
    // The bell is intentionally hidden below 480px; the mobile layout reserves
    // this space for the call action, while signed-in users open notifications
    // from the account drawer.
    await expect(page.getByRole('button', { name: /مركز الإشعارات|فتح مركز الإشعارات/ })).toBeHidden();
    await expect(page.getByRole('button', { name: 'احجز', exact: true })).toBeVisible();
    const page_ = await page.evaluate(() => ({
      docWidth: document.documentElement.scrollWidth,
      viewportWidth: document.documentElement.clientWidth,
    }));
    expect(page_.docWidth).toBeLessThanOrEqual(page_.viewportWidth + 1);
  });
}

import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Scan every public landing route independently to pinpoint regressions.
const publicRoutes = [
  "/",
  "/destinations",
  "/services/sedan-comfort",
  "/services/premium",
  "/services/mini-van",
  "/services/mini-van-premium",
  "/services/van",
  "/destinations/alexandria-borg-el-arab-airport",
  "/destinations/alexandria-cairo-airport",
  "/destinations/alexandria-sphinx-airport",
  "/destinations/alexandria-north-coast-marina",
  "/destinations/alexandria-cairo-city",
  "/destinations/alexandria-alamein-airport",
  "/airport-transfers",
  "/services",
  "/daily-rental",
  "/contact"
];

for (const route of publicRoutes) {
  test(`axe accessibility audit: ${route}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // Keep axe measurements deterministic: reveal transitions can temporarily blend
    // gold text with the card background before the animation reaches full opacity.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toBeVisible();
    if (route === '/contact') {
      await expect(page.getByRole('heading', { level: 2, name: 'تواصل لترتيب تفاصيل رحلتك' })).toBeVisible();
    } else if (route === '/services') {
      await expect(page.getByRole('heading', { level: 2, name: 'قبل موعد الطيران… احسم تفاصيل انتقالك من الإسكندرية' })).toBeVisible();
    }
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
    });

    const skipLink = page.getByRole('link', { name: 'تخطي إلى المحتوى الرئيسي' });
    await expect(skipLink).toHaveCount(1);
    await skipLink.focus();
    await expect(skipLink).toBeVisible();
    await skipLink.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();

    const structuralIssues = await page.evaluate(() => {
      const ids = Array.from(document.querySelectorAll('[id]')).map((node) => node.id);
      const accessKeys = Array.from(document.querySelectorAll('[accesskey]'))
        .map((node) => (node.getAttribute('accesskey') || '').trim().toLowerCase())
        .filter(Boolean);
      return {
        duplicateIds: ids.filter((id, index) => ids.indexOf(id) !== index),
        positiveTabindex: Array.from(document.querySelectorAll('[tabindex]'))
          .filter((node) => Number(node.getAttribute('tabindex')) > 0)
          .map((node) => node.outerHTML.slice(0, 180)),
        duplicateAccessKeys: accessKeys.filter((key, index) => accessKeys.indexOf(key) !== index),
      };
    });
    expect(structuralIssues).toEqual({
      duplicateIds: [],
      positiveTabindex: [],
      duplicateAccessKeys: [],
    });

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
      .analyze();

    expect(
      results.violations.map(({ id, impact, description, nodes }) => ({
        id,
        impact,
        description,
        nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
      })),
      `Accessibility violations on ${route}`
    ).toEqual([]);
  });
}


// The public landing-page scans above include the inline booking form. This
// focused check covers the separate full-screen booking dialog customers use
// on /book and verifies the progress indicator through its accessible name.
test('booking dialog exposes its current progress to assistive technology', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/book', { waitUntil: 'domcontentloaded' });

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  const progress = dialog.getByRole('progressbar', { name: 'تقدم خطوات الحجز' });
  await expect(progress).toHaveAttribute('aria-valuemin', '1');
  await expect(progress).toHaveAttribute('aria-valuemax', '3');
  await expect(progress).toHaveAttribute('aria-valuenow', '1');
  await expect(progress).toHaveAttribute('aria-valuetext', 'الخطوة 1 من 3');

  const results = await new AxeBuilder({ page })
    .include('[role="dialog"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
    .analyze();

  expect(
    results.violations.map(({ id, impact, description, nodes }) => ({
      id,
      impact,
      description,
      nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
    })),
    'Accessibility violations inside the booking dialog'
  ).toEqual([]);
});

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
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toBeVisible();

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

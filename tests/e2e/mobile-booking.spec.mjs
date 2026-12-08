import { test, expect } from '@playwright/test';

const localDateAfterDays = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

test.use({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});

test('mobile customer can complete the transfer wizard through final review without submitting', async ({ page }) => {
  // Keep this a deterministic, non-destructive UI test: never write to the live
  // Firebase project and never open the customer's WhatsApp handoff.
  await page.route('**/*googleapis.com/**', (route) => route.abort());
  await page.goto('/book');

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(page.getByRole('heading', { name: 'احجز رحلتك الخاصة' })).toBeVisible();

  await page.locator('#bk-date').fill(localDateAfterDays(1));
  await page.locator('#bk-time').fill('10:30');
  await page.getByRole('button', { name: 'لا', exact: true }).click();
  await page.getByRole('button', { name: 'متابعة إلى الركاب والسيارة' }).click();

  await expect(page.locator('#bk-passengers')).toBeVisible();
  await page.locator('#bk-passengers').fill('2');
  await page.locator('#bk-luggage').fill('1');
  await page.getByRole('button', { name: 'متابعة إلى بيانات العميل' }).click();

  await expect(page.locator('#bk-fullname')).toBeVisible();
  await page.locator('#bk-fullname').fill('عميل اختبار');
  await page.locator('#bk-phone').fill('+201000000000');
  await expect(page.getByText('ملخص الرحلة')).toBeVisible();
  await expect(page.getByRole('button', { name: 'إرسال الحجز' })).toBeEnabled();

  const dimensions = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
    dialogWidth: document.querySelector('[role="dialog"]')?.getBoundingClientRect().width ?? 0,
  }));
  expect(dimensions.documentWidth).toBeLessThanOrEqual(dimensions.viewportWidth + 1);
  expect(dimensions.dialogWidth).toBeLessThanOrEqual(dimensions.viewportWidth + 1);
});

test('mobile daily-rental form exposes the package and required customer fields', async ({ page }) => {
  await page.route('**/*googleapis.com/**', (route) => route.abort());
  await page.goto('/book');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'التأجير اليومي بالإسكندرية' }).click();

  await expect(page.getByText('اختر باقة التأجير اليومي داخل الإسكندرية')).toBeVisible();
  await expect(page.locator('#daily-date')).toBeVisible();
  await expect(page.locator('#daily-time')).toBeVisible();
  await expect(page.locator('#daily-name')).toBeVisible();
  await expect(page.locator('#daily-phone')).toBeVisible();
  await expect(page.getByRole('button', { name: 'إرسال الحجز' })).toBeEnabled();
});

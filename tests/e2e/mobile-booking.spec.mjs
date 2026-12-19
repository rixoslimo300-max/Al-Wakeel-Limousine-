import { test, expect } from '@playwright/test';

const blockProductionGoogleApis = /^https:\/\/(?:[a-z0-9-]+\.)*googleapis\.com\//;

const localDateAfterDays = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

async function mockServerBookingApi(page) {
  await page.route('https://al-wakeel-booking-reminders.rixos-limo300.workers.dev/api/bookings', async (route) => {
    const origin = route.request().headers().origin || 'http://localhost:4173';
    const corsHeaders = {
      'access-control-allow-origin': origin,
      'access-control-allow-methods': 'POST, OPTIONS',
      'access-control-allow-headers': 'authorization, content-type',
    };
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders });
      return;
    }
    const submission = route.request().postDataJSON();
    const record = submission.mode === 'daily_rental'
      ? { ...submission.record, estimatedPrice: submission.packageId === 'daily-rental-12h' ? 3600 : 2800, pricingType: 'fixed' }
      : {
          ...submission.record,
          outboundPrice: 850,
          outboundPricingType: 'fixed',
          returnPrice: submission.record.hasReturnTrip ? 850 : null,
          returnPricingType: submission.record.hasReturnTrip ? 'fixed' : null,
          estimatedPrice: submission.record.hasReturnTrip ? 1700 : 850,
          pricingType: 'fixed',
          requiresPriceReview: false,
        };
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      headers: corsHeaders,
      body: JSON.stringify({ ok: true, bookingId: submission.bookingId, record }),
    });
  });
}

test.use({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});


test('selecting airport pickup immediately changes the default route to airport -> customer', async ({ page }) => {
  await page.goto('/book');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  const pickup = page.locator('#bk-pickup');
  const dropoff = page.locator('#bk-dropoff');
  await expect(pickup).toHaveValue('الإسكندرية');
  await expect(dropoff).toHaveValue('مطار برج العرب الدولي');

  await page.getByRole('button', { name: 'استقبال من المطار', exact: true }).click();

  // The airport is the exact place of the pickup group and its city follows.
  await expect(page.locator('#bk-pickup-street')).toHaveValue('مطار برج العرب الدولي');
  await expect(pickup).toHaveValue('برج العرب');
  await expect(dropoff).toHaveValue('الإسكندرية');
});

test('restored airport-pickup draft normalizes the route to airport -> customer', async ({ page }) => {
  await page.addInitScript(() => {
    window.sessionStorage.setItem('alwakeel_booking_draft_v4', JSON.stringify({
      formData: {
        tripType: 'استقبال من المطار',
        pickupLocation: 'الإسكندرية',
        dropoffLocation: 'مطار برج العرب الدولي',
        pickupCity: 'الإسكندرية',
        dropoffCity: 'برج العرب',
      },
      step: 1,
      expiresAt: Date.now() + 60 * 60 * 1000,
    }));
  });

  await page.goto('/book');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(page.locator('#bk-pickup-street')).toHaveValue('مطار برج العرب الدولي');
  await expect(page.locator('#bk-pickup')).toHaveValue('برج العرب');
  await expect(page.locator('#bk-dropoff')).toHaveValue('الإسكندرية');
});

test('booking dialog stays mounted while the customer types an address', async ({ page }) => {
  await page.goto('/book');
  const dialog = page.getByRole('dialog');
  const pickup = page.locator('#bk-pickup');

  await expect(dialog).toBeVisible();
  const district = page.locator('#bk-pickup-district');
  await district.fill('كفر عبده رشدي');
  await expect(district).toHaveValue('كفر عبده رشدي');
  await page.waitForTimeout(700);

  await expect(dialog).toBeVisible();
  await expect(district).toHaveValue('كفر عبده رشدي');
  await expect(page).toHaveURL(/\/book\/?$/);
});

test('mobile customer can submit a transfer booking from the final review on a phone', async ({ page }) => {
  // Keep this a deterministic, non-destructive UI test: never write to the live
  // Firebase project and never open the customer's WhatsApp handoff.
  await mockServerBookingApi(page);
  await page.route(blockProductionGoogleApis, (route) => route.abort());
  await page.context().route('https://wa.me/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Mock handoff</title>' }));
  await page.context().route('https://web.whatsapp.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Mock handoff</title>' }));
  await page.goto('/book');

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(page.getByRole('heading', { name: 'احجز رحلتك الخاصة' })).toBeVisible();

  await page.locator('#bk-date').fill(localDateAfterDays(1));
  await page.locator('#bk-time').fill('10:30');
  await page.getByRole('button', { name: 'لا', exact: true }).click();
  // Choosing no return advances the wizard directly to passenger selection.
  await expect(page.locator('#bk-passengers')).toBeVisible();
  await page.locator('#bk-passengers').fill('2');
  await page.locator('#bk-luggage').fill('1');
  await page.locator('#bk-luggage').press('Tab');
  // Blurring the last required capacity field advances directly to customer details.
  await expect(page.locator('#bk-fullname')).toBeVisible();
  await page.locator('#bk-fullname').fill('عميل اختبار');
  await page.locator('#bk-phone').fill('+201000000000');
  await expect(page.getByText('ملخص الرحلة')).toBeVisible();
  const consent = page.locator('label').filter({ hasText: 'أوافق على معالجة بيانات الحجز' }).locator('input[type="checkbox"]');
  await consent.check();
  await page.getByRole('button', { name: 'إرسال الحجز' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'تم تسجيل طلبك بنجاح' })).toBeVisible({ timeout: 20_000 });

  const dimensions = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
    dialogWidth: document.querySelector('[role="dialog"]')?.getBoundingClientRect().width ?? 0,
  }));
  expect(dimensions.documentWidth).toBeLessThanOrEqual(dimensions.viewportWidth + 1);
  expect(dimensions.dialogWidth).toBeLessThanOrEqual(dimensions.viewportWidth + 1);
});

test('mobile daily-rental form can submit a booking against the emulator', async ({ page }) => {
  await mockServerBookingApi(page);
  await page.route(blockProductionGoogleApis, (route) => route.abort());
  await page.context().route('https://wa.me/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Mock handoff</title>' }));
  await page.context().route('https://web.whatsapp.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Mock handoff</title>' }));
  await page.goto('/book');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'التأجير اليومي بالإسكندرية' }).click();

  await expect(page.getByText('اختر باقة التأجير اليومي داخل الإسكندرية')).toBeVisible();
  await expect(page.locator('#daily-date')).toBeVisible();
  await expect(page.locator('#daily-time')).toBeVisible();
  await expect(page.locator('#daily-name')).toBeVisible();
  await page.locator('#daily-date').fill(localDateAfterDays(1));
  await page.locator('#daily-time').fill('09:30');
  await page.locator('#daily-name').fill('عميل تأجير اختبار');
  await page.locator('#daily-phone').fill('+201000000000');
  const consent = page.locator('label').filter({ hasText: 'أوافق على معالجة بيانات الحجز' }).locator('input[type="checkbox"]');
  await consent.check();
  await page.getByRole('button', { name: 'إرسال الحجز' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'تم تسجيل طلبك بنجاح' })).toBeVisible({ timeout: 20_000 });
});

test('inline quick booking form keeps its confirmed endpoints, stays clear of the WhatsApp bubble and shares only the blank form', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');

  const bar = page.locator('#quick-booking-bar');
  await expect(bar).toBeVisible();

  // The approved three-field layout is still the one on screen.
  await expect(page.locator('#qb-origin-district')).toBeVisible();
  await expect(page.locator('#qb-origin-street')).toBeVisible();
  await expect(page.locator('#qb-destination-district')).toBeVisible();
  await expect(page.locator('#qb-destination-street')).toBeVisible();

  // The app's own defaults are confirmed endpoints: no warning about a missing city.
  await expect(bar.locator('.aw-place-unresolved')).toHaveCount(0);
  await expect(page.locator('#qb-origin-city-status')).toHaveText('✓ الإسكندرية');
  await expect(page.locator('#qb-destination-city-status')).toHaveText('✓ مطار برج العرب الدولي');

  // The floating bubble steps aside while the form reaches its corner of the
  // screen instead of covering the passenger, luggage or date controls.
  const bubble = page.locator('a[aria-label="تواصل معنا عبر واتساب"]');
  await expect(bubble).not.toHaveAttribute('aria-hidden', 'true');
  await page.locator('#qb-luggage').scrollIntoViewIfNeeded();
  await expect(bubble).toHaveAttribute('aria-hidden', 'true');
  await expect(bubble).toHaveCSS('opacity', '0');
  await expect(bubble).toHaveAttribute('tabindex', '-1');

  await page.evaluate(() => {
    const form = document.querySelector('#quick-booking-bar');
    const rect = form.getBoundingClientRect();
    window.scrollTo(0, rect.top + window.scrollY + rect.height + 400);
  });
  await expect(bubble).not.toHaveAttribute('aria-hidden', 'true');
  await expect(bubble).toHaveCSS('opacity', '1');

  // Sharing is user-initiated and offers the blank public form only.
  await bar.getByRole('button', { name: 'مشاركة رابط استمارة الحجز الفاضية' }).click();
  await expect(bar.getByRole('button', { name: 'مشاركة رابط استمارة الحجز الفاضية' })).toContainText('تم نسخ رابط الاستمارة');
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('https://al-wakeel-limousine.pages.dev/book');
  await expect(page).toHaveURL(/\/$/);
});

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

  // One field per endpoint: the airport lands in the pickup box and the other
  // endpoint becomes the city.
  await expect(pickup).toHaveValue('مطار برج العرب الدولي');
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
  await expect(page.locator('#bk-pickup')).toHaveValue('مطار برج العرب الدولي');
  await expect(page.locator('#bk-dropoff')).toHaveValue('الإسكندرية');
});

test('booking dialog stays mounted while the customer types an address', async ({ page }) => {
  await page.goto('/book');
  const dialog = page.getByRole('dialog');
  const pickup = page.locator('#bk-pickup');

  await expect(dialog).toBeVisible();
  await pickup.fill('كفر عبده رشدي');
  await expect(pickup).toHaveValue('كفر عبده رشدي');
  await page.waitForTimeout(700);

  await expect(dialog).toBeVisible();
  await expect(pickup).toHaveValue('كفر عبده رشدي');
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
  // 12-hour Arabic control: 10:30 صباحاً, never an English AM/PM picker.
  await page.locator('#bk-time-hour').selectOption('10');
  await page.locator('#bk-time-minute').selectOption('30');
  await page.locator('#bk-time-period').selectOption('am');
  await expect(page.locator('#bk-time-spoken')).toContainText('10:30 صباحاً');
  // No return trip: the form starts without one, so nothing to decline.
  // Choosing no return advances the wizard directly to passenger selection.
  await expect(page.locator('#bk-passengers')).toBeVisible();
  await page.locator('#bk-passengers').fill('2');
  await page.locator('#bk-luggage').fill('1');
  await page.locator('#bk-luggage').press('Tab');
  // Page one ends with «التالي»; page two carries the customer details.
  await page.getByRole('button', { name: 'التالي', exact: true }).click();
  await expect(page.locator('#bk-fullname')).toBeVisible();
  await page.locator('#bk-fullname').fill('عميل اختبار');
  await page.locator('#bk-phone').fill('+201000000000');
  await expect(page.getByText('ملخص الرحلة')).toBeVisible();
  await expect(page.locator('#bk-booking-consent')).toHaveCount(0);
  await page.getByRole('button', { name: 'أرسل طلب الحجز' }).click();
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
  await expect(page.locator('#daily-time-hour')).toBeVisible();
  await expect(page.locator('#daily-name')).toBeVisible();
  await page.locator('#daily-date').fill(localDateAfterDays(1));
  await page.locator('#daily-time-hour').selectOption('9');
  await page.locator('#daily-time-minute').selectOption('30');
  await page.locator('#daily-time-period').selectOption('am');
  await page.locator('#daily-name').fill('عميل تأجير اختبار');
  await page.locator('#daily-phone').fill('+201000000000');
  await expect(page.locator('#bk-booking-consent')).toHaveCount(0);
  await page.getByRole('button', { name: 'أرسل طلب الحجز' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'تم تسجيل طلبك بنجاح' })).toBeVisible({ timeout: 20_000 });
});

test('inline quick booking form keeps its confirmed endpoints, stays clear of the WhatsApp bubble and shares only the blank form', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');

  const bar = page.locator('#quick-booking-bar');
  await expect(bar).toBeVisible();

  // One address box per endpoint.
  await expect(page.locator('#qb-origin')).toBeVisible();
  await expect(page.locator('#qb-destination')).toBeVisible();
  await expect(page.locator('#qb-origin-district')).toHaveCount(0);
  await expect(page.locator('#qb-origin-street')).toHaveCount(0);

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

test('the single address box resolves a listed area to its city and keeps an unknown name', async ({ page }) => {
  await page.goto('/book');
  const pickup = page.locator('#bk-pickup');
  await expect(page.getByRole('dialog')).toBeVisible();

  // Wait for the real autocomplete (not the deferred fallback) before typing.
  await expect(page.locator('#bk-pickup-city-status')).toBeVisible();
  await pickup.fill('سموحة');
  await expect(page.locator('#bk-pickup-city-status')).toHaveClass(/aw-place-resolved/);
  await expect(page.locator('#bk-pickup-city-status')).toContainText('الإسكندرية');

  await pickup.fill('كومباوند مش مسجل');
  await expect(page.locator('#bk-pickup-city-status')).toHaveClass(/aw-place-unresolved/);
  await expect(pickup).toHaveValue('كومباوند مش مسجل');
});

test('the trip time is chosen in Arabic and reads the same way everywhere', async ({ page }) => {
  await page.goto('/book');
  await expect(page.getByRole('dialog')).toBeVisible();

  await page.locator('#bk-date').fill('2026-12-20');
  await page.locator('#bk-time-hour').selectOption('6');
  await page.locator('#bk-time-minute').selectOption('45');
  await page.locator('#bk-time-period').selectOption('pm');

  // Plain Arabic under the control, no English AM/PM anywhere on the page.
  await expect(page.locator('#bk-time-spoken')).toContainText('6:45 مساءً');
  const body = await page.getByRole('dialog').innerText();
  expect(body).not.toMatch(/\b(AM|PM|am|pm)\b/);

  // The stored value is still the 24-hour time the booking and WhatsApp use.
  expect(await page.locator('#bk-time').inputValue()).toBe('18:45');

  await page.locator('#bk-passengers').fill('2');
  await page.locator('#bk-passengers').press('Tab');
  await page.locator('#bk-luggage').fill('1');
  await page.locator('#bk-luggage').press('Tab');

  // The review repeats the same wording.
  await page.getByRole('button', { name: 'التالي', exact: true }).click();
  await expect(page.locator('#bk-fullname')).toBeVisible();
  await expect(page.getByRole('dialog')).toContainText('6:45 مساءً');
});

test('the company booking option is gone', async ({ page }) => {
  await page.goto('/book');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('#bk-company')).toHaveCount(0);
  const body = await page.getByRole('dialog').innerText();
  expect(body).not.toContain('الحجز لصالح شركة');
  expect(body).not.toContain('اسم الشركة');
});

test('page one holds the trip and «التالي» opens page two with the review and submit', async ({ page }) => {
  await page.goto('/book');
  await expect(page.getByRole('dialog')).toBeVisible();

  // Page one: trip, passengers, category, price and the single «التالي».
  await expect(page.locator('#bk-pickup')).toBeVisible();
  await expect(page.locator('#bk-passengers')).toBeVisible();
  await expect(page.getByRole('button', { name: 'التالي', exact: true })).toBeVisible();
  await expect(page.locator('#bk-fullname')).toHaveCount(0);
  await expect(page.locator('#bk-submit')).toHaveCount(0);
  // The stops block, the notes field and the company option are gone.
  await expect(page.getByText('محطات إضافية على المسار')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'إضافة محطة' })).toHaveCount(0);
  await expect(page.locator('#bk-notes')).toHaveCount(0);
  await expect(page.locator('#bk-company')).toHaveCount(0);

  await page.locator('#bk-date').fill('2026-12-20');
  await page.locator('#bk-time-hour').selectOption('10');
  await page.locator('#bk-time-minute').selectOption('30');
  await page.locator('#bk-time-period').selectOption('am');
  await page.locator('#bk-passengers').fill('2');
  await page.locator('#bk-passengers').press('Tab');
  await page.locator('#bk-luggage').fill('1');
  await page.locator('#bk-luggage').press('Tab');
  await page.getByRole('button', { name: 'التالي', exact: true }).click();

  // Page two: customer details, review, one submit, no consent checkbox.
  await expect(page.locator('#bk-fullname')).toBeVisible();
  await expect(page.getByText('ملخص الرحلة')).toBeVisible();
  await expect(page.locator('#bk-submit')).toHaveCount(1);
  await expect(page.locator('#bk-booking-consent')).toHaveCount(0);
  await expect(page.locator('#bk-pickup')).toHaveCount(0);
  await expect(page.getByRole('progressbar')).toHaveCount(0);
});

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

/** Pick a date the way the customer does: day, month in Arabic, year. */
async function pickArabicDate(page, id, isoDate) {
  // Some destination pages keep the inline home form mounted behind the
  // booking dialog. Scope to the last (active dialog) copy when IDs repeat.
  const picker = page.locator(`#${id}-picker`).last();
  const dateField = page.locator(`#${id}`).last();
  await picker.fill(isoDate);
  await expect(picker).toHaveValue(isoDate);
  await expect(dateField).toHaveValue(isoDate);
}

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


test('booking starts without an assumed route and supports an airport pickup selected by the customer', async ({ page }) => {
  await page.goto('/book');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  const pickup = page.locator('#bk-pickup');
  const dropoff = page.locator('#bk-dropoff');
  await expect(pickup).toHaveValue('');
  await expect(dropoff).toHaveValue('');
  await expect(pickup).toHaveAttribute('placeholder', 'ادخل مكان التحرك');
  await expect(dropoff).toHaveAttribute('aria-label', 'اختر مطار الوصول');

  await page.getByRole('button', { name: 'استقبال من المطار', exact: true }).click();
  await expect(pickup).toHaveAttribute('aria-label', 'اختر مطار التحرك');
  await expect(dropoff).toHaveAttribute('placeholder', 'الوجهة أو مكان الوصول');
  await pickup.selectOption({ label: 'مطار الإسكندرية الدولي' });
  await dropoff.fill('الإسكندرية');
  await expect(pickup).toHaveValue('مطار الإسكندرية الدولي');
  await expect(dropoff).toHaveValue('الإسكندرية');
});

test('legacy implicit Alexandria-to-airport draft is cleared instead of restoring an assumed route', async ({ page }) => {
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
  await expect(page.locator('#bk-pickup')).toHaveValue('');
  await expect(page.locator('#bk-dropoff')).toHaveValue('');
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

test('mobile customer can complete the three-step transfer booking on a phone', async ({ page }) => {
  await mockServerBookingApi(page);
  await page.route(blockProductionGoogleApis, (route) => route.abort());
  await page.context().route('https://wa.me/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Mock handoff</title>' }));
  await page.context().route('https://web.whatsapp.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Mock handoff</title>' }));
  await page.goto('/book');

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(page.getByRole('heading', { name: 'احجز رحلتك الخاصة' })).toBeVisible();

  // Step 1: customer-selected route and schedule.
  await page.locator('#bk-pickup').fill('الإسكندرية');
  await page.locator('#bk-dropoff').fill('مطار برج العرب الدولي');
  await page.getByRole('button', { name: 'توصيل إلى المطار', exact: true }).click();
  await pickArabicDate(page, 'bk-date', localDateAfterDays(1));
  await page.locator('#bk-time-hour').selectOption('10');
  await page.locator('#bk-time-minute').selectOption('30');
  await page.locator('#bk-time-period').selectOption('am');
  await expect(page.locator('#bk-passengers')).toHaveCount(0);
  await page.getByRole('button', { name: 'متابعة', exact: true }).click();

  // Step 2: capacity, eligible category and live price.
  await expect(dialog).toContainText('الخطوة 2 من 3');
  await expect(page.locator('#bk-passengers')).toBeVisible();
  await page.locator('#bk-passengers').fill('2');
  await page.locator('#bk-luggage').fill('1');
  await page.getByRole('button', { name: 'متابعة لبياناتك' }).click();

  // Step 3: customer details, final review and send.
  await expect(dialog).toContainText('الخطوة 3 من 3');
  await expect(page.locator('#bk-fullname')).toBeVisible();
  await page.locator('#bk-fullname').fill('عميل اختبار');
  await page.locator('#bk-phone').fill('+201000000000');
  await expect(page.getByText('ملخص الرحلة')).toBeVisible();
  await expect(page.locator('#bk-booking-consent')).toHaveCount(0);
  await page.getByRole('button', { name: 'أرسل طلب الحجز' }).click();

  // The order is recorded in place: the customer sees the confirmation card with
  // the order number and opens WhatsApp from its button. Nothing navigates away
  // by itself, so the number is never missed.
  await expect(page).toHaveURL(/\/book\/?$/);
  const confirmation = page.getByRole('status').filter({ hasText: 'تم تسجيل طلبك بنجاح' });
  await expect(confirmation).toBeVisible();
  await expect(confirmation).toContainText('رقم الطلب');
  await expect(confirmation.getByRole('link', { name: /افتح واتساب/ })).toHaveAttribute('href', /^https:\/\/wa\.me\//);
});

test('first step shows the current approved fare and route survives back navigation', async ({ page }) => {
  await page.goto('/book');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.locator('#bk-pickup').fill('الإسكندرية');
  await page.locator('#bk-dropoff').fill('مطار الإسكندرية الدولي');
  await page.getByRole('button', { name: 'توصيل إلى المطار', exact: true }).click();
  await expect(dialog.getByTestId('early-booking-price')).toBeVisible();
  await expect(dialog.getByTestId('early-booking-price')).toContainText('850');
  await pickArabicDate(page, 'bk-date', localDateAfterDays(1));
  await page.locator('#bk-time-hour').selectOption('10');
  await page.locator('#bk-time-minute').selectOption('30');
  await page.locator('#bk-time-period').selectOption('am');
  await dialog.getByRole('button', { name: 'متابعة', exact: true }).click();
  await expect(dialog).toContainText('الخطوة 2 من 3');
  await page.locator('#bk-passengers').fill('2');
  await page.locator('#bk-luggage').fill('1');
  await dialog.getByRole('button', { name: 'رجوع', exact: true }).click();
  await expect(dialog).toContainText('الخطوة 1 من 3');
  await expect(page.locator('#bk-pickup')).toHaveValue('الإسكندرية');
  await expect(page.locator('#bk-dropoff')).toHaveValue('مطار الإسكندرية الدولي');
  await expect(dialog.getByTestId('early-booking-price')).toBeVisible();
});

test('address status explicitly confirms the city and leaves an unknown place unconfirmed', async ({ page }) => {
  await page.goto('/book');
  const pickup = page.locator('#bk-pickup');
  await pickup.fill('سموحة');
  await expect(page.locator('#bk-pickup-city-status')).toContainText('الإسكندرية');
  await expect(page.locator('#bk-pickup-city-status')).toContainText('المدينة المعتمدة');
  await pickup.fill('كمباوند غير معروف');
  await expect(page.locator('#bk-pickup-city-status')).toContainText('اختر المدينة');
});

test('failed booking save stays on the review step and preserves the customer details', async ({ page }) => {
  await page.route('https://al-wakeel-booking-reminders.rixos-limo300.workers.dev/api/bookings', async (route) => {
    const origin = route.request().headers().origin || 'http://localhost:4173';
    await route.fulfill({
      status: 503,
      contentType: 'application/json',
      headers: {
        'access-control-allow-origin': origin,
        'access-control-allow-methods': 'POST, OPTIONS',
        'access-control-allow-headers': 'authorization, content-type',
      },
      body: JSON.stringify({ ok: false, error: 'تعذر الاتصال بخدمة تسجيل الحجز' }),
    });
  });
  await page.route(blockProductionGoogleApis, (route) => route.abort());
  await page.goto('/book');
  await page.locator('#bk-pickup').fill('الإسكندرية');
  await page.locator('#bk-dropoff').fill('مطار برج العرب الدولي');
  await page.getByRole('button', { name: 'توصيل إلى المطار', exact: true }).click();
  await pickArabicDate(page, 'bk-date', localDateAfterDays(1));
  await page.locator('#bk-time-hour').selectOption('10');
  await page.locator('#bk-time-minute').selectOption('30');
  await page.locator('#bk-time-period').selectOption('am');
  await page.getByRole('button', { name: 'متابعة', exact: true }).click();
  await page.locator('#bk-passengers').fill('2');
  await page.locator('#bk-luggage').fill('1');
  await page.getByRole('button', { name: 'متابعة لبياناتك' }).click();
  await page.locator('#bk-fullname').fill('عميل اختبار');
  await page.locator('#bk-phone').fill('+201000000000');
  await page.getByRole('button', { name: 'أرسل طلب الحجز' }).click();
  await expect(page.getByRole('alert')).toContainText('تعذر إكمال الإرسال');
  await expect(page.getByRole('alert')).toContainText('محفوظة على هذا الجهاز');
  await expect(page.locator('#bk-fullname')).toHaveValue('عميل اختبار');
  await expect(page.locator('#bk-phone')).toHaveValue('+201000000000');
  await expect(page).toHaveURL(/\/book\/?$/);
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
  await expect(page.locator('#daily-date-picker')).toBeVisible();
  await expect(page.locator('#daily-time-hour')).toBeVisible();
  await expect(page.locator('#daily-name')).toBeVisible();
  await expect(page.getByRole('dialog')).toContainText('خطوة 1 من 2');
  await pickArabicDate(page, 'daily-date', localDateAfterDays(1));
  await page.locator('#daily-time-hour').selectOption('9');
  await page.locator('#daily-time-minute').selectOption('30');
  await page.locator('#daily-time-period').selectOption('am');
  await page.locator('#daily-name').fill('عميل تأجير اختبار');
  await page.locator('#daily-phone').fill('+201000000000');
  // Step one hands over to step two, which carries the review and the send.
  await page.getByRole('button', { name: 'متابعة', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('خطوة 2 من 2');
  await expect(page.getByText('ملخص طلب التأجير اليومي')).toBeVisible();
  await expect(page.locator('#bk-booking-consent')).toHaveCount(0);
  await page.getByRole('button', { name: 'أرسل طلب الحجز' }).click();
  // Daily rental keeps the customer on the confirmation card as well.
  await expect(page).toHaveURL(/\/book\/?$/);
  const rentalConfirmation = page.getByRole('status').filter({ hasText: 'تم تسجيل طلبك بنجاح' });
  await expect(rentalConfirmation).toBeVisible();
  await expect(rentalConfirmation).toContainText('رقم الطلب');
  await expect(rentalConfirmation.getByRole('link', { name: /افتح واتساب/ })).toHaveAttribute('href', /^https:\/\/wa\.me\//);
});

test('the home page carries the same three-step booking form and the header lifts it over the page', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#quick-booking-bar')).toHaveCount(0);
  const inline = page.locator('#home-booking #booking-form-root');
  await page.locator('#home-booking').scrollIntoViewIfNeeded();
  await expect(inline).toBeVisible();
  await expect(inline.locator('#bk-pickup')).toBeVisible();
  await expect(inline.locator('#bk-passengers')).toHaveCount(0);
  await expect(inline).toContainText('الخطوة 1 من 3');

  await page.locator('#bk-pickup').fill('الإسكندرية');
  await page.locator('#bk-dropoff').fill('مطار برج العرب الدولي');
  await inline.getByRole('button', { name: 'توصيل إلى المطار', exact: true }).click();
  await pickArabicDate(page, 'bk-date', localDateAfterDays(1));
  await page.locator('#bk-time-hour').selectOption('10');
  await page.locator('#bk-time-minute').selectOption('30');
  await page.locator('#bk-time-period').selectOption('am');
  await inline.getByRole('button', { name: 'متابعة', exact: true }).click();

  await expect(inline).toContainText('الخطوة 2 من 3');
  await expect(inline.locator('#bk-passengers')).toBeVisible();
  await page.locator('#bk-passengers').fill('2');
  await page.locator('#bk-luggage').fill('1');
  await inline.getByRole('button', { name: 'متابعة لبياناتك' }).click();

  await expect(inline).toContainText('الخطوة 3 من 3');
  await expect(inline.locator('#bk-fullname')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // The header lifts the same form and preserves its current step.
  await page.locator('header').getByRole('button', { name: 'احجز', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('الخطوة 3 من 3');
  await expect(dialog.locator('#bk-fullname')).toBeVisible();
  await dialog.getByRole('button', { name: 'إغلاق نافذة الحجز' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(inline).toBeVisible();
});

test('the booking button opens the form on pages that do not carry the inline form', async ({ page }) => {
  // Regression: the header button used to call itself instead of opening the
  // dialog on every page without the embedded form, so the click did nothing.
  for (const path of ['/services/sedan-comfort', '/about']) {
    await page.goto(path);
    await page.locator('header').getByRole('button', { name: 'احجز', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 15_000 });
    await expect(dialog).toContainText('احجز رحلتك الخاصة');
    await expect(dialog.locator('#bk-pickup')).toBeVisible();
    await dialog.getByRole('button', { name: 'إغلاق نافذة الحجز' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
});

test('the single address box resolves a listed area to its city and keeps an unknown name', async ({ page }) => {
  await page.goto('/book');
  const pickup = page.locator('#bk-pickup');
  await expect(page.getByRole('dialog')).toBeVisible();

  // The city status is shown once the customer enters a location.
  await pickup.fill('سموحة');
  await expect(page.locator('#bk-pickup-city-status')).toBeVisible();
  await expect(page.locator('#bk-pickup-city-status')).toHaveClass(/aw-place-resolved/);
  await expect(page.locator('#bk-pickup-city-status')).toContainText('الإسكندرية');

  await pickup.fill('كومباوند مش مسجل');
  await expect(page.locator('#bk-pickup-city-status')).toHaveClass(/aw-place-unresolved/);
  await expect(pickup).toHaveValue('كومباوند مش مسجل');
});

test('the trip time is chosen in Arabic and reads the same way throughout the three steps', async ({ page }) => {
  await page.goto('/book');
  await expect(page.getByRole('dialog')).toBeVisible();


  await page.locator('#bk-pickup').fill('الإسكندرية');
  await page.locator('#bk-dropoff').fill('مطار برج العرب الدولي');
  await page.getByRole('button', { name: 'توصيل إلى المطار', exact: true }).click();
  await pickArabicDate(page, 'bk-date', localDateAfterDays(1));
  await page.locator('#bk-time-hour').selectOption('6');
  await page.locator('#bk-time-minute').selectOption('45');
  await page.locator('#bk-time-period').selectOption('pm');
  await expect(page.locator('#bk-time-spoken')).toContainText('6:45 مساءً');
  const body = await page.getByRole('dialog').innerText();
  expect(body).not.toMatch(/\b(AM|PM|am|pm)\b/);
  expect(await page.locator('#bk-time').inputValue()).toBe('18:45');

  await page.getByRole('button', { name: 'متابعة', exact: true }).click();
  await page.locator('#bk-passengers').fill('2');
  await page.locator('#bk-luggage').fill('1');
  await page.getByRole('button', { name: 'متابعة لبياناتك' }).click();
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

test('transfer booking separates trip, capacity and customer details into three steps', async ({ page }) => {
  await page.goto('/book');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  // Step 1: route and schedule only.
  await expect(page.locator('#bk-pickup')).toBeVisible();
  await expect(page.locator('#bk-passengers')).toHaveCount(0);
  await expect(page.locator('#bk-fullname')).toHaveCount(0);
  await expect(dialog).toContainText('الخطوة 1 من 3');
  await expect(page.getByRole('button', { name: 'متابعة', exact: true })).toBeVisible();

  await page.locator('#bk-pickup').fill('الإسكندرية');
  await page.locator('#bk-dropoff').fill('مطار برج العرب الدولي');
  await page.getByRole('button', { name: 'توصيل إلى المطار', exact: true }).click();
  await pickArabicDate(page, 'bk-date', localDateAfterDays(1));
  await page.locator('#bk-time-hour').selectOption('10');
  await page.locator('#bk-time-minute').selectOption('30');
  await page.locator('#bk-time-period').selectOption('am');
  await page.getByRole('button', { name: 'متابعة', exact: true }).click();

  // Step 2: passenger/luggage counts and the appropriate service tier.
  await expect(dialog).toContainText('الخطوة 2 من 3');
  await expect(page.locator('#bk-passengers')).toBeVisible();
  await expect(page.locator('#bk-fullname')).toHaveCount(0);
  await page.locator('#bk-passengers').fill('2');
  await page.locator('#bk-luggage').fill('1');
  await expect(page.locator('#bk-luggage')).toHaveValue('1');
  await expect(dialog).toContainText('إجمالي الرحلة');
  await page.getByRole('button', { name: 'متابعة لبياناتك' }).click();

  // Step 3: contact details and the final review.
  await expect(dialog).toContainText('الخطوة 3 من 3');
  await expect(page.locator('#bk-fullname')).toBeVisible();
  await expect(page.getByText('ملخص الرحلة')).toBeVisible();
  await expect(page.locator('#bk-submit')).toHaveCount(1);
  await expect(page.locator('#bk-booking-consent')).toHaveCount(0);
  await expect(page.locator('#bk-pickup')).toHaveCount(0);
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '3');
});

test('a destination page opens the route first and shows its quote in the vehicle step', async ({ page }) => {
  const expectedQuoteText = {
    'alexandria-borg-el-arab-airport': '850',
    'alexandria-cairo-city': 'عرض سعر بعد مراجعة التفاصيل',
  };
  for (const slug of Object.keys(expectedQuoteText)) {
    await page.goto(`/destinations/${slug}`);
    const bookingButtonName = slug === 'alexandria-borg-el-arab-airport' ? 'احجز إلى مطار برج العرب' : 'احجز هذه الرحلة';
    await page.getByRole('button', { name: bookingButtonName, exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 15_000 });
    await expect(dialog.locator('#bk-pickup')).toBeVisible();
    await expect(dialog.locator('#bk-pickup')).toHaveValue('الإسكندرية');
    await expect(dialog).toContainText('الخطوة 1 من 3');
    await expect(dialog).toContainText(slug === 'alexandria-borg-el-arab-airport' ? '850' : 'السعر بعد مراجعة تفاصيل المسار');

    await pickArabicDate(page, 'bk-date', localDateAfterDays(1));
    await dialog.locator('#bk-time-hour').selectOption('10');
    await dialog.locator('#bk-time-minute').selectOption('30');
    await dialog.locator('#bk-time-period').selectOption('am');
    await dialog.getByRole('button', { name: 'متابعة', exact: true }).click();
    await expect(dialog).toContainText('الخطوة 2 من 3');
    await expect(dialog).toContainText(expectedQuoteText[slug]);
    await expect(dialog.getByRole('button', { name: 'إغلاق نافذة الحجز' })).toBeVisible();
    await dialog.getByRole('button', { name: 'إغلاق نافذة الحجز' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
});


test('Borg El Arab guide opens a prefilled airport-arrival booking route', async ({ page }) => {
  await page.goto('/destinations/alexandria-borg-el-arab-airport/');
  await page.getByRole('button', { name: 'اطلب استقبالًا من المطار', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  await expect(dialog.locator('#bk-pickup')).toHaveValue('مطار الإسكندرية الدولي');
  await expect(dialog.locator('#bk-dropoff')).toHaveValue('الإسكندرية');
  await expect(dialog).toContainText('الخطوة 1 من 3');
  await expect(dialog.getByRole('button', { name: 'إغلاق نافذة الحجز' })).toBeVisible();
});

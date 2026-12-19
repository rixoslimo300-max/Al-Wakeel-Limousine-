import { test, expect } from '@playwright/test';

// A phone on Chrome for Android: the header install entry is hidden so it cannot
// crowd the brand, and the only visible one lives in the menu drawer.
test.use({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  userAgent:
    'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
});

const directInstallButton = (page) =>
  page.getByRole('button', { name: 'تثبيت تطبيق الوكيل ليموزين' });
const guideButton = (page) =>
  page.getByRole('button', { name: 'تثبيت تطبيق الوكيل على Android' });

async function openMenu(page) {
  await page.getByRole('button', { name: 'فتح قائمة التنقل' }).click();
  await expect(page.locator('#mobile-navigation-dialog')).toBeVisible();
}

// Chrome fires beforeinstallprompt once per page load, usually before the drawer
// exists. The drawer must still offer the browser's own install dialog.
test('the menu install entry opens the browser install prompt captured before the menu opened', async ({
  page,
}) => {
  await page.goto('/');

  await page.evaluate(() => {
    window.__installPromptCalls = 0;
    const event = new Event('beforeinstallprompt', { cancelable: true });
    event.prompt = async () => {
      window.__installPromptCalls += 1;
    };
    event.userChoice = Promise.resolve({ outcome: 'accepted', platform: 'web' });
    window.dispatchEvent(event);
  });

  await openMenu(page);

  await expect(directInstallButton(page)).toBeVisible();
  await expect(guideButton(page)).toHaveCount(0);

  await directInstallButton(page).click();

  await expect.poll(() => page.evaluate(() => window.__installPromptCalls)).toBe(1);
  // Accepted: the app is installed, so no install entry is left in the drawer.
  await expect(directInstallButton(page)).toHaveCount(0);
});

// Without the browser event (a phone Chrome has not offered the prompt on, or
// one where the prompt was already used) the written steps stay as the fallback.
test('the menu keeps the written install steps when the browser offers no prompt', async ({
  page,
}) => {
  await page.goto('/');
  await openMenu(page);

  await expect(guideButton(page)).toBeVisible();
  await expect(directInstallButton(page)).toHaveCount(0);

  await guideButton(page).click();
  await expect(page.getByRole('dialog', { name: /تثبيت تطبيق الوكيل على Android/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'فهمت ذلك' })).toBeVisible();
});

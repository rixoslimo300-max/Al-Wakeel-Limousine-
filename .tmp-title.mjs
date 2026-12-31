import { chromium } from '@playwright/test';
const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
for (const path of ['/about/', '/services/', '/airport-transfers/', '/install/']) {
  await page.goto('http://127.0.0.1:4173' + path, { waitUntil: 'networkidle', timeout: 45000 }).catch(()=>{});
  await page.waitForTimeout(1800);
  const info = await page.evaluate(() => ({
    title: document.title,
    desc: (document.head.querySelector('meta[name="description"]')?.content || '').slice(0, 60),
    og: (document.head.querySelector('meta[property="og:title"]')?.content || '').slice(0, 80),
  }));
  console.log(path, JSON.stringify(info));
}
await browser.close();

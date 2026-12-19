import { chromium } from 'playwright';
const ctx = await chromium.launchPersistentContext('/tmp/probe/auth-profile', { executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'], viewport: { width: 400, height: 900 } });
const page = await ctx.newPage();
const net = [];
page.on('response', async (r) => {
  const u = r.url();
  if (/identitytoolkit|securetoken|accounts\.google\.com|apis\.google\.com/.test(u)) {
    let body = '';
    try { body = (await r.text()).slice(0, 400); } catch {}
    net.push(`RES ${r.status()} ${u} :: ${body}`);
  }
});
const logs = [];
page.on('console', m => logs.push(`[${m.type()}] ${m.text()}`.slice(0, 300)));
page.on('pageerror', e => logs.push(`[pageerror] ${String(e).slice(0,300)}`));

await page.goto('https://al-wakeel-limousine.pages.dev/', { waitUntil: 'load' });
await page.waitForTimeout(3500);
const label = await page.evaluate(() => {
  const b = [...document.querySelectorAll('button,a')].map(x => (x.textContent||'').trim()).filter(t => /دخول|Google|جوجل/.test(t));
  return b.slice(0, 6);
});
let popupInfo = null;
try {
  const [popup] = await Promise.all([
    page.waitForEvent('popup', { timeout: 12000 }),
    page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find(x => /دخول/.test(x.textContent || ''));
      if (btn) btn.click();
    }),
  ]);
  await popup.waitForLoadState('domcontentloaded').catch(() => {});
  await popup.waitForTimeout(4000);
  popupInfo = { url: popup.url(), text: (await popup.evaluate(() => document.body.innerText).catch(() => '')).slice(0, 900) };
} catch (e) { popupInfo = { error: String(e).slice(0, 200) }; }
await page.waitForTimeout(2500);
const notices = await page.evaluate(() => [...document.querySelectorAll('[role="alert"],[role="status"]')].map(x => (x.textContent||'').trim()).slice(0,5));
console.log(JSON.stringify({ label, popupInfo, notices, net: net.slice(0, 12), logs: logs.slice(0, 20) }, null, 1));
await ctx.close();

import { chromium } from 'playwright';
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome', args:['--no-sandbox']});
const ctx = await b.newContext({viewport:{width:390,height:844}, locale:'ar-EG'});
const p = await ctx.newPage();
const bodies = [];
p.on('response', async r => {
  const u = r.url();
  if (u.includes('Listen/channel') && r.status() === 200) {
    try { const t = await r.text(); if (t.includes('pricingRules') || t.includes('origin') || t.includes('destination')) bodies.push(t); } catch {}
  }
});
await p.goto('https://al-wakeel-limousine.pages.dev/', {waitUntil:'domcontentloaded'});
await p.waitForTimeout(12000);
console.log('captured bodies:', bodies.length);
if (bodies.length) {
  const joined = bodies.join('\n');
  const idx = joined.indexOf('pricingRules');
  console.log('pricingRules idx:', idx);
  console.log(joined.slice(Math.max(0, idx-200), idx+3000).slice(0,3000));
}
await b.close();

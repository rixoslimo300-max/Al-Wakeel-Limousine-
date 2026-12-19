import { chromium } from 'playwright';
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome', args:['--no-sandbox']});
const ctx = await b.newContext({viewport:{width:390,height:844}, locale:'ar-EG'});
const p = await ctx.newPage();
const console_ = [];
p.on('console', m => { if (/catalog|pricing|permission|denied/i.test(m.text())) console_.push(m.type()+': '+m.text().slice(0,160)); });
const reqs = [];
p.on('response', async r => {
  const u = r.url();
  if (u.includes('firestore.googleapis.com') || u.includes('/google.firestore')) {
    reqs.push({url: u.slice(0,140), status: r.status()});
  }
});
await p.goto('https://al-wakeel-limousine.pages.dev/', {waitUntil:'domcontentloaded'});
await p.waitForTimeout(9000);
console.log('console:', console_.slice(0,8));
console.log('firestore reqs:', reqs.slice(0,10));
await b.close();

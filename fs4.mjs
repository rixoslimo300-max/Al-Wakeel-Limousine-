import { chromium } from 'playwright';
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome', args:['--no-sandbox']});
const ctx = await b.newContext({viewport:{width:390,height:844}, locale:'ar-EG'});
const p = await ctx.newPage();
let stream = '';
p.on('response', async r => {
  if (r.url().includes('Listen/channel') && r.status() === 200) {
    try { stream += await r.text(); } catch {}
  }
});
await p.goto('https://al-wakeel-limousine.pages.dev/', {waitUntil:'domcontentloaded'});
await p.waitForTimeout(12000);
const ids = [...new Set([...stream.matchAll(/documents\/pricingRules\/([A-Za-z0-9_-]+)/g)].map(m=>m[1]))];
console.log('ids:', ids);
const KEY='AIzaSyCLczZPJOHi40JRJMq9QWlisWWlrn6uZmg';
const base='https://firestore.googleapis.com/v1/projects/gen-lang-client-0549936851/databases/ai-studio-b275346b-7a44-492c-932b-7c87a20b5557/documents/pricingRules/';
for (const id of ids) {
  const res = await fetch(`${base}${id}?key=${KEY}`);
  if (res.status !== 200) { console.log(id, 'GET', res.status); continue; }
  const j = await res.json();
  const f = j.fields || {};
  const flat = {};
  for (const [k,v] of Object.entries(f)) flat[k] = v.stringValue ?? v.integerValue ?? v.doubleValue ?? v.booleanValue ?? (v.arrayValue ? 'array' : v.mapValue ? 'map' : Object.keys(v)[0]);
  console.log(id, '=>', JSON.stringify(flat));
}
await b.close();

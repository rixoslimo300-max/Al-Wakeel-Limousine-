import { chromium } from 'playwright';
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome', args:['--no-sandbox']});
const ctx = await b.newContext({viewport:{width:390,height:844}, locale:'ar-EG'});
const p = await ctx.newPage();
let token = null;
p.on('request', r => {
  const u = r.url();
  if (u.includes('firestore.googleapis.com')) {
    const h = r.headers();
    if (h['authorization'] && !token) token = h['authorization'];
  }
});
await p.goto('https://al-wakeel-limousine.pages.dev/', {waitUntil:'domcontentloaded'});
await p.waitForTimeout(10000);
if (!token) { console.log('no token captured'); await b.close(); process.exit(0); }
const bearer = token.replace(/^Bearer\s+/i, '');
const url = 'https://firestore.googleapis.com/v1/projects/gen-lang-client-0549936851/databases/ai-studio-b275346b-7a44-492c-932b-7c87a20b5557/documents/pricingRules?pageSize=100';
const res = await fetch(url, { headers: { Authorization: 'Bearer ' + bearer } });
console.log('status', res.status);
const json = await res.json();
const docs = json.documents || [];
console.log('docs', docs.length);
for (const d of docs) {
  const f = d.fields || {};
  const flat = {};
  for (const [k,v] of Object.entries(f)) {
    flat[k] = v.stringValue ?? v.integerValue ?? v.doubleValue ?? v.booleanValue ?? (v.arrayValue ? 'array' : v.mapValue ? 'map' : Object.keys(v)[0]);
  }
  console.log(d.name.split('/').pop(), JSON.stringify(flat));
}
await b.close();

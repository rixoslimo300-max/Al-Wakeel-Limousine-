import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { SITE_ORIGIN } from '../config/site-origin.mjs';

const SITE = new URL(process.env.E2E_SITE_URL || SITE_ORIGIN);
const TIMEOUT = 15000;
const failures = [];
const warnings = [];
const links = [];
const buttons = [];
const pages = [];
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
page.setDefaultTimeout(5000);

function classifyLink(raw, source) {
  let url;
  try { url = new URL(raw, source); } catch { return { kind: 'invalid', url: raw }; }
  if (url.protocol === 'mailto:') return { kind: 'mailto', url: url.href, valid: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(decodeURIComponent(url.pathname)) };
  if (url.protocol === 'tel:') return { kind: 'tel', url: url.href, valid: /^\+?[0-9().\-\s]{7,}$/.test(url.pathname) };
  if (/^(whatsapp:)$/.test(url.protocol)) return { kind: 'app-deep-link', url: url.href, valid: true };
  if (!['http:', 'https:'].includes(url.protocol)) return { kind: 'unsupported-scheme', url: url.href };
  if (url.origin === SITE.origin) return { kind: 'internal', url: url.href };
  return { kind: 'external', url: url.href };
}
const statusCache = new Map();
async function getStatus(url) {
  if (statusCache.has(url)) return statusCache.get(url);
  const result = (async () => {
    try {
      const response = await context.request.get(url, { timeout: TIMEOUT, maxRedirects: 10, failOnStatusCode: false });
      return { status: response.status(), finalUrl: response.url(), contentType: response.headers()['content-type'] || '' };
    } catch (error) {
      return { error: String(error).slice(0, 300) };
    }
  })();
  statusCache.set(url, result);
  return result;
}
const sitemapResponse = await context.request.get(new URL('/sitemap.xml', SITE).href, { timeout: TIMEOUT });
if (!sitemapResponse.ok()) throw new Error('Cannot fetch sitemap.xml: HTTP ' + sitemapResponse.status());
const sitemap = await sitemapResponse.text();
const routes = [...new Set([...sitemap.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)].map(m => m[1].trim()))];
if (!routes.length) throw new Error('sitemap.xml contains no <loc> entries');
const foreignRoutes = routes.filter((routeUrl) => new URL(routeUrl).origin !== SITE.origin);
if (foreignRoutes.length) {
  throw new Error(
    `Sitemap routes must use the configured canonical origin ${SITE.origin}; found ${foreignRoutes.length} foreign route(s): ${foreignRoutes.slice(0, 3).join(', ')}`,
  );
}

for (const routeUrl of routes) {
  const entry = { route: routeUrl, status: null, pageErrors: [], consoleErrors: [] };
  page.removeAllListeners('pageerror');
  page.removeAllListeners('console');
  page.on('pageerror', e => entry.pageErrors.push(String(e).slice(0, 250)));
  page.on('console', m => { if (m.type() === 'error') entry.consoleErrors.push(m.text().slice(0, 250)); });
  try {
    const response = await page.goto(routeUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    entry.status = response?.status() ?? null;
    if (entry.status === null || entry.status < 200 || entry.status >= 400) {
      failures.push({ page: routeUrl, kind: 'page-response', status: entry.status });
    }
    await page.waitForTimeout(1200);
    const snapshot = await page.evaluate(() => ({
      title: document.title,
      anchors: [...document.querySelectorAll('a[href]')].map((a, i) => ({
        href: a.getAttribute('href'), text: (a.innerText || a.getAttribute('aria-label') || a.title || '').trim().slice(0, 160),
        target: a.target || '', rel: a.rel || '', selector: a.id ? '#' + a.id : a.getAttribute('data-testid') ? '[data-testid="' + a.getAttribute('data-testid') + '"]' : 'a:nth-of-type(' + (i + 1) + ')'
      })),
      buttons: [...document.querySelectorAll('button,[role="button"],input[type="button"],input[type="submit"]')].map((b, i) => ({
        text: (b.innerText || b.getAttribute('aria-label') || b.getAttribute('title') || b.value || '').trim().slice(0, 160),
        type: b.getAttribute('type') || '', disabled: !!b.disabled || b.getAttribute('aria-disabled') === 'true',
        expanded: b.getAttribute('aria-expanded'), controls: b.getAttribute('aria-controls'),
        inForm: !!b.closest('form'), selector: b.id ? '#' + b.id : b.getAttribute('data-testid') ? '[data-testid="' + b.getAttribute('data-testid') + '"]' : 'button:nth-of-type(' + (i + 1) + ')'
      })),
      ids: [...document.querySelectorAll('[id]')].map(n => n.id)
    }));
    entry.title = snapshot.title;
    if (entry.pageErrors.length) failures.push({ page: routeUrl, kind: 'page-runtime-error', errors: entry.pageErrors });
    if (entry.consoleErrors.length) warnings.push({ page: routeUrl, kind: 'console-error', errors: entry.consoleErrors });
    pages.push(entry);
    for (const a of snapshot.anchors) {
      const parsed = classifyLink(a.href || '', routeUrl);
      const item = { page: routeUrl, text: a.text, raw: a.href, target: a.target, rel: a.rel, selector: a.selector, ...parsed };
      if (parsed.kind === 'internal' || parsed.kind === 'external') {
        const checked = await getStatus(parsed.url);
        Object.assign(item, checked);
        const targetUrl = new URL(parsed.url);
        if (parsed.kind === 'internal' && targetUrl.hash && targetUrl.pathname === new URL(routeUrl).pathname) {
          const targetId = decodeURIComponent(targetUrl.hash.slice(1));
          if (!snapshot.ids.includes(targetId)) {
            item.fragmentError = 'Missing in-page target #' + targetId;
            failures.push(item);
          }
        }
        if (parsed.kind === 'internal' && (checked.status < 200 || checked.status >= 400 || checked.error)) failures.push(item);
        // A page, link or button of ours that is broken is our own fault and fails
        // the job. An outside site that is down, rate-limiting or serving a broken
        // certificate is not: it is counted, listed and printed as a warning, and
        // the job still passes.
        else if (parsed.kind === 'external' && (checked.error || checked.status < 200 || checked.status >= 400)) warnings.push(item);
      } else if (parsed.kind === 'invalid' || (parsed.valid === false)) failures.push(item);
      else if (parsed.kind === 'unsupported-scheme') warnings.push(item);
      links.push(item);
    }
    for (const b of snapshot.buttons) buttons.push({ page: routeUrl, ...b, exercised: false, outcome: 'inventory-only' });
    // Snapshot the safe disclosures first: querying a live locator while
    // aria-expanded changes can shift its indexes and skip controls.
    // Never submit, sign in, create a booking, open phone/WhatsApp, or mutate records.
    const disclosureCandidates = await page.locator('button[aria-controls][aria-expanded="false"]:not(:disabled)').evaluateAll(els =>
      els.map(el => ({
        controls: el.getAttribute('aria-controls') || '',
        label: ((el.innerText || el.getAttribute('aria-label') || '').trim()).slice(0, 160),
        inForm: !!el.closest('form')
      }))
    );
    // Run FAQ disclosures before opening the mobile drawer so its overlay cannot block them.
    disclosureCandidates.sort((a, b) => Number(a.controls === 'mobile-navigation-dialog') - Number(b.controls === 'mobile-navigation-dialog'));
    for (const candidate of disclosureCandidates) {
      const { controls, label, inForm } = candidate;
      if (!controls || inForm || /حجز|إرسال|تأكيد|دخول|واتساب|اتصال|حذف|حفظ|دفع|booking|submit|login|whatsapp|phone|delete|save|pay/i.test(label)) continue;
      const control = page.locator('button[aria-controls="' + controls.replaceAll('"', '\\"') + '"]');
      const target = page.locator('[id="' + controls.replaceAll('"', '\\"') + '"]');
      const before = await control.getAttribute('aria-expanded').catch(() => null);
      const targetBefore = await target.isVisible().catch(() => false);
      let clickError = '';
      try {
        await control.click({ timeout: 4000 });
      } catch (error) {
        clickError = String(error).slice(0, 300);
      }
      if (!clickError) await page.waitForTimeout(250);
      const after = await control.getAttribute('aria-expanded').catch(() => null);
      const targetAfter = await target.isVisible().catch(() => false);
      const changed = before !== after || targetBefore !== targetAfter;
      const idx = buttons.findIndex(x => x.page === routeUrl && x.controls === controls && x.text === label);
      if (idx >= 0) {
        buttons[idx].exercised = !clickError;
        buttons[idx].targetVisibleBefore = targetBefore;
        buttons[idx].targetVisibleAfter = targetAfter;
        buttons[idx].outcome = clickError ? 'click-error' : changed ? 'state-changed' : 'clicked-no-state-change';
        if (clickError) buttons[idx].clickError = clickError;
      }
      if (clickError) failures.push({ page: routeUrl, kind: 'safe-control-click', text: label, controls, error: clickError });
      else if (!changed) warnings.push({ page: routeUrl, kind: 'safe-control-no-state-change', text: label, controls });

      // Opening the drawer reveals navigation anchors and controls absent from the initial DOM.
      if (!clickError && controls === 'mobile-navigation-dialog' && targetAfter) {
        const drawerAnchors = await target.locator('a[href]').evaluateAll(els => els.map((a, i) => ({
          href: a.getAttribute('href') || '', text: (a.innerText || a.getAttribute('aria-label') || a.title || '').trim().slice(0, 160),
          target: a.target || '', rel: a.rel || '', selector: '#mobile-navigation-dialog a:nth-of-type(' + (i + 1) + ')'
        })));
        for (const a of drawerAnchors) {
          const parsed = classifyLink(a.href, routeUrl);
          const item = { page: routeUrl, text: a.text, raw: a.href, target: a.target, rel: a.rel, selector: a.selector, section: 'mobile-drawer', ...parsed };
          if (parsed.kind === 'internal' || parsed.kind === 'external') {
            const checked = await getStatus(parsed.url); Object.assign(item, checked);
            if (parsed.kind === 'internal' && (checked.status < 200 || checked.status >= 400 || checked.error)) failures.push(item);
            else if (parsed.kind === 'external' && (checked.error || checked.status === 403 || checked.status === 429 || checked.status >= 500)) warnings.push(item);
            else if (parsed.kind === 'external' && checked.status >= 400) failures.push(item);
          } else if (parsed.kind === 'invalid' || parsed.valid === false) failures.push(item);
          else if (parsed.kind === 'unsupported-scheme') warnings.push(item);
          links.push(item);
        }
        const drawerButtons = await target.locator('button').evaluateAll(els => els.map((b, i) => ({
          text: (b.innerText || b.getAttribute('aria-label') || b.getAttribute('title') || b.value || '').trim().slice(0, 160),
          type: b.getAttribute('type') || '', disabled: !!b.disabled || b.getAttribute('aria-disabled') === 'true',
          inForm: !!b.closest('form'), expanded: b.getAttribute('aria-expanded'), controls: b.getAttribute('aria-controls'),
          selector: '#mobile-navigation-dialog button:nth-of-type(' + (i + 1) + ')'
        })));
        for (const b of drawerButtons) buttons.push({ page: routeUrl, ...b, section: 'mobile-drawer', exercised: false, outcome: 'inventory-only' });

        // Test the nested destinations disclosure and inventory its newly revealed links.
        const destinationsToggle = target.locator('button[aria-controls="drawer-destinations"]');
        if (await destinationsToggle.count().catch(() => 0)) {
          const beforeDestinations = await destinationsToggle.getAttribute('aria-expanded').catch(() => null);
          const destinationsPanel = page.locator('[id="drawer-destinations"]');
          let destinationsClickError = '';
          let openedByAudit = false;
          if (beforeDestinations === 'false') {
            try { await destinationsToggle.click({ timeout: 3000 }); openedByAudit = true; }
            catch (error) { destinationsClickError = String(error).slice(0, 300); }
            if (!destinationsClickError) await page.waitForTimeout(150);
          }
          const destinationsVisible = await destinationsPanel.isVisible().catch(() => false);
          const toggleIndex = buttons.findIndex(x => x.page === routeUrl && x.section === 'mobile-drawer' && x.controls === 'drawer-destinations');
          if (toggleIndex >= 0) {
            buttons[toggleIndex].exercised = !destinationsClickError && openedByAudit && destinationsVisible;
            buttons[toggleIndex].outcome = destinationsClickError ? 'click-error' : destinationsVisible ? (openedByAudit ? 'expanded-and-verified' : 'already-open-and-verified') : 'destinations-not-visible';
            if (destinationsClickError) buttons[toggleIndex].clickError = destinationsClickError;
          }
          if (destinationsClickError || !destinationsVisible) {
            failures.push({ page: routeUrl, kind: 'mobile-destinations-disclosure', error: destinationsClickError || 'Destinations panel did not become visible' });
          } else {
            const destinationAnchors = await destinationsPanel.locator('a[href]').evaluateAll(els => els.map((a, i) => ({
              href: a.getAttribute('href') || '', text: (a.innerText || a.getAttribute('aria-label') || a.title || '').trim().slice(0, 160),
              target: a.target || '', rel: a.rel || '', selector: '#drawer-destinations a:nth-of-type(' + (i + 1) + ')'
            })));
            for (const a of destinationAnchors) {
              const parsed = classifyLink(a.href, routeUrl);
              const item = { page: routeUrl, text: a.text, raw: a.href, target: a.target, rel: a.rel, selector: a.selector, section: 'mobile-destinations', ...parsed };
              if (parsed.kind === 'internal' || parsed.kind === 'external') {
                const checked = await getStatus(parsed.url); Object.assign(item, checked);
                if (parsed.kind === 'internal' && (checked.status < 200 || checked.status >= 400 || checked.error)) failures.push(item);
                else if (parsed.kind === 'external' && (checked.error || checked.status === 403 || checked.status === 429 || checked.status >= 500)) warnings.push(item);
                else if (parsed.kind === 'external' && checked.status >= 400) failures.push(item);
              } else if (parsed.kind === 'invalid' || parsed.valid === false) failures.push(item);
              else if (parsed.kind === 'unsupported-scheme') warnings.push(item);
              links.push(item);
            }
          }
          if (openedByAudit && !destinationsClickError) {
            await destinationsToggle.click({ timeout: 3000 }).catch(() => {});
            await page.waitForTimeout(100);
          }
        }

        const closeButton = target.locator('button[aria-label="إغلاق القائمة"]');
        let closeError = '';
        try { await closeButton.click({ timeout: 3000 }); } catch (error) { closeError = String(error).slice(0, 300); }
        if (!closeError) await page.waitForTimeout(150);
        const closed = !(await target.isVisible().catch(() => false));
        const closeIndex = buttons.findIndex(x => x.page === routeUrl && x.section === 'mobile-drawer' && x.text === 'إغلاق القائمة');
        if (closeIndex >= 0) {
          buttons[closeIndex].exercised = !closeError && closed;
          buttons[closeIndex].outcome = closeError ? 'click-error' : closed ? 'close-verified' : 'close-did-not-hide-drawer';
          if (closeError) buttons[closeIndex].clickError = closeError;
        }
        if (closeError || !closed) failures.push({ page: routeUrl, kind: 'mobile-drawer-close', error: closeError || 'Drawer remained visible after close click' });
      }
    }
  } catch (error) {
    entry.error = String(error).slice(0, 400);
    failures.push({ page: routeUrl, kind: 'page-load', error: entry.error });
    pages.push(entry);
  }
}

await mkdir('artifacts/link-button-audit', { recursive: true });
const report = {
  generatedAt: new Date().toISOString(), site: SITE.href, routeCount: routes.length,
  pageCount: pages.length, anchors: links.length, buttonCount: buttons.length,
  internal: links.filter(x => x.kind === 'internal').length,
  external: links.filter(x => x.kind === 'external').length,
  failureCount: failures.length, warningCount: warnings.length, pages, links, buttons, failures, warnings
};
await writeFile('artifacts/link-button-audit/report.json', JSON.stringify(report, null, 2));
const csvRows = [['page','kind','raw','resolved','status','finalUrl','text','selector','error','section'],
  ...links.map(x => [x.page,x.kind,x.raw,x.url,x.status ?? '',x.finalUrl ?? '',x.text,x.selector,x.error ?? '',x.section ?? 'initial'])];
const csv = csvRows.map(row => row.map(v => '"' + String(v ?? '').replaceAll('"','""') + '"').join(',')).join('\n');
await writeFile('artifacts/link-button-audit/links.csv', csv);
const buttonCsv = [['page','text','type','disabled','inForm','ariaExpanded','ariaControls','exercised','outcome','selector','section','targetVisibleBefore','targetVisibleAfter','clickError'],
  ...buttons.map(x => [x.page,x.text,x.type,x.disabled,x.inForm,x.expanded,x.controls,x.exercised,x.outcome,x.selector,x.section ?? 'initial',x.targetVisibleBefore ?? '',x.targetVisibleAfter ?? '',x.clickError ?? ''])];
await writeFile('artifacts/link-button-audit/buttons.csv', buttonCsv.map(row => row.map(v => '"' + String(v ?? '').replaceAll('"','""') + '"').join(',')).join('\n'));
console.log(JSON.stringify({ site: report.site, pages: report.pageCount, anchors: report.anchors, buttons: report.buttons, internal: report.internal, external: report.external, failures: report.failures, warnings: report.warnings }, null, 2));
// The summary the job log shows first: what is ours and broken, and what is
// outside our control and only worth knowing about.
const externalIssues = links.filter(x => x.kind === 'external' && (x.error || typeof x.status !== 'number' || x.status < 200 || x.status >= 400));
const internalLinkFailures = failures.filter(x => x.kind === 'internal');
const pageFailures = failures.filter(x => String(x.kind || '').startsWith('page-') || x.kind === 'invalid');
console.log('\nLink audit summary');
console.log('  our pages checked: ' + pages.length + ', failing: ' + pageFailures.length);
console.log('  our links checked: ' + links.filter(x => x.kind === 'internal').length + ', failing: ' + internalLinkFailures.length);
console.log('  outside links checked: ' + links.filter(x => x.kind === 'external').length + ', not answering: ' + externalIssues.length + ' (warning only)');
for (const issue of externalIssues.slice(0, 10)) {
  const state = issue.status ?? String(issue.error || '').slice(0, 70);
  console.log('    - ' + state + ' ' + issue.url + ' (on ' + issue.page + ')');
}
if (externalIssues.length > 10) console.log('    ... and ' + (externalIssues.length - 10) + ' more in artifacts/link-button-audit/links.csv');
await browser.close();
if (failures.length) process.exit(1);

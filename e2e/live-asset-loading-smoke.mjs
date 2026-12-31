// Audit every same-origin resource actually requested by a fresh browser and
// by a Googlebot User-Agent. The UA is simulated; this does not impersonate
// Google's source IP ranges or prove what Googlebot itself received.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { SITE_ORIGIN } from '../config/site-origin.mjs';

const SITE = process.env.E2E_SITE_URL || SITE_ORIGIN;
const oldReportedAssets = [
  '/assets/booking-domain-DChCpFrt.js',
  '/assets/hero_soueast_s07_sm-B8Rrnkyl.webp',
  '/assets/index-D7rSPd4e.js',
  '/deferred-cloudflare-insights.js',
];
const agents = [
  ['browser-like', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36'],
  ['Googlebot-UA', 'Googlebot/2.1 (+http://www.google.com/bot.html)'],
];
const browser = await chromium.launch({ headless: true });
const failures = [];

try {
  for (const [label, userAgent] of agents) {
    const context = await browser.newContext({
      viewport: { width: 412, height: 915 },
      userAgent,
      serviceWorkers: 'block',
    });
    const page = await context.newPage();
    const resources = new Map();
    const failedRequests = [];

    page.on('response', (response) => {
      const request = response.request();
      const url = response.url();
      if (url.startsWith(SITE + '/') && request.resourceType() !== 'document') {
        resources.set(url, {
          status: response.status(),
          type: request.resourceType(),
          contentType: response.headers()['content-type'] || '',
        });
      }
    });
    page.on('requestfailed', (request) => {
      if (request.url().startsWith(SITE + '/')) {
        failedRequests.push({
          url: request.url(),
          type: request.resourceType(),
          error: request.failure()?.errorText || 'request failed',
        });
      }
    });

    const document = await page.goto(SITE + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    assert.equal(document?.status(), 200, label + ': homepage must return HTTP 200');
    await page.waitForTimeout(1500);
    // Font readiness and image decoding must never hold the entire deployment
    // gate open indefinitely (lazy images can remain undecoded off-screen).
    await page.evaluate(async () => {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 5000)),
      ]);
      const visibleOrLoadedImages = [...document.images].filter(
        (image) => image.complete && image.currentSrc,
      );
      await Promise.race([
        Promise.all(visibleOrLoadedImages.map((image) => image.decode().catch(() => null))),
        new Promise((resolve) => setTimeout(resolve, 5000)),
      ]);
    });

    const currentReferences = await page.evaluate(() => ({
      scripts: [...document.scripts].map((node) => node.src).filter(Boolean),
      images: [...document.images].map((node) => node.currentSrc || node.src).filter(Boolean),
      stylesheets: [...document.querySelectorAll('link[rel="stylesheet"]')].map((node) => node.href),
      preloads: [...document.querySelectorAll('link[rel="preload"]')].map((node) => node.href),
    }));
    for (const [kind, urls] of Object.entries(currentReferences)) {
      for (const url of urls) {
        if (!url.startsWith(SITE + '/')) continue;
        if (!resources.has(url)) {
          const response = await context.request.get(url, { timeout: 20000, failOnStatusCode: false });
          resources.set(url, {
            status: response.status(),
            type: kind,
            contentType: response.headers()['content-type'] || '',
            verifiedBy: 'direct-fetch-fallback',
          });
        }
      }
    }

    console.log('AGENT ' + label);
    console.log('DOCUMENT ' + document.url() + ' status=' + document.status());
    for (const [url, detail] of [...resources.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      console.log('RESOURCE status=' + detail.status + ' type=' + detail.type + ' content-type=' + detail.contentType + ' url=' + url);
      if (detail.status < 200 || detail.status >= 400) {
        failures.push({ agent: label, url, status: detail.status });
      }
    }
    for (const item of failedRequests) {
      console.log('REQUEST_FAILED ' + JSON.stringify({ agent: label, ...item }));
      failures.push({ agent: label, ...item });
    }

    // Probe the exact old hashed URLs from the Search Console screenshot.
    // A 404 here is diagnostic, not a failure by itself: old hashes can be
    // obsolete after a newer HTML document has been published.
    for (const path of oldReportedAssets) {
      const response = await context.request.get(SITE + path, { timeout: 20000, failOnStatusCode: false });
      console.log('REPORTED_OLD_ASSET status=' + response.status() + ' path=' + path);
    }
    await context.close();
  }
} finally {
  await browser.close();
}

if (failures.length) {
  console.error('Same-origin live resource failures: ' + JSON.stringify(failures, null, 2));
  process.exit(1);
}
console.log('LIVE ASSET AUDIT PASSED: all same-origin resources requested by both User-Agents returned successful HTTP responses.');

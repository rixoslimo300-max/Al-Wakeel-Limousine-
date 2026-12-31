// Verify the deployed sitemap and robots.txt as external crawlers receive them.
// Googlebot is simulated by User-Agent only; this does not impersonate Google's IP ranges.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { SITE_ORIGIN, SITEMAP_PAGES } from '../config/sitemap-pages.mjs';

const sitemapUrl = new URL('/sitemap.xml', SITE_ORIGIN).href;
const robotsUrl = new URL('/robots.txt', SITE_ORIGIN).href;
const expectedUrls = new Set(SITEMAP_PAGES.map(({ path }) => new URL(path, SITE_ORIGIN).href));
const userAgents = [
  ['browser-like', 'Mozilla/5.0 (compatible; AlWakeelLiveSitemapCheck/1.0)'],
  ['Googlebot-UA', 'Googlebot/2.1 (+http://www.google.com/bot.html)'],
];

async function get(url, userAgent) {
  const response = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(25000),
    headers: { 'user-agent': userAgent, accept: url.endsWith('.xml') ? 'application/xml,text/xml,*/*' : 'text/plain,*/*' },
  });
  const body = await response.text();
  console.log(`${url} | status=${response.status} | type=${response.headers.get('content-type') ?? '(missing)'} | final=${response.url} | bytes=${Buffer.byteLength(body)}`);
  assert.equal(response.status, 200, `${url} must return HTTP 200`);
  assert.equal(response.url, url, `${url} must not redirect to another resource or challenge page`);
  return { response, body };
}

const browser = await chromium.launch({ headless: true });
try {
  const parsed = [];
  for (const [label, userAgent] of userAgents) {
    console.log(`Checking live endpoints as ${label}...`);
    const sitemap = await get(sitemapUrl, userAgent);
    const sitemapType = sitemap.response.headers.get('content-type') ?? '';
    assert.match(sitemapType, /(?:application|text)\/(?:[a-z0-9.+-]*\+)?xml\b/i, 'sitemap must be served with an XML content type');
    assert.match(sitemap.body.trimStart(), /^(?:<\?xml\s|<urlset\b)/, 'sitemap response must be XML, not an HTML challenge or error page');

    const page = await browser.newPage();
    const xml = await page.evaluate((source) => {
      const document = new DOMParser().parseFromString(source, 'application/xml');
      const parserError = document.querySelector('parsererror');
      if (parserError) return { error: parserError.textContent };
      const root = document.documentElement;
      const nodes = [...document.getElementsByTagNameNS('http://www.sitemaps.org/schemas/sitemap/0.9', 'url')];
      return {
        root: root.localName,
        namespace: root.namespaceURI,
        urls: nodes.map((node) => ({
          loc: node.getElementsByTagNameNS('http://www.sitemaps.org/schemas/sitemap/0.9', 'loc')[0]?.textContent?.trim() ?? '',
          lastmod: node.getElementsByTagNameNS('http://www.sitemaps.org/schemas/sitemap/0.9', 'lastmod')[0]?.textContent?.trim() ?? '',
        })),
      };
    }, sitemap.body);
    await page.close();

    assert.equal(xml.error, undefined, `sitemap XML must parse: ${xml.error ?? ''}`);
    assert.equal(xml.root, 'urlset', 'sitemap root must be <urlset>');
    assert.equal(xml.namespace, 'http://www.sitemaps.org/schemas/sitemap/0.9', 'sitemap namespace must be the official namespace');
    assert.equal(xml.urls.length, expectedUrls.size, `sitemap must contain exactly ${expectedUrls.size} URLs`);
    const actualUrls = xml.urls.map(({ loc }) => loc);
    assert.equal(new Set(actualUrls).size, actualUrls.length, 'sitemap must not contain duplicate URLs');
    assert.deepEqual([...actualUrls].sort(), [...expectedUrls].sort(), 'sitemap URLs must exactly match the configured public route set');
    for (const entry of xml.urls) {
      assert.match(entry.lastmod, /^\d{4}-\d{2}-\d{2}$/, `invalid lastmod for ${entry.loc}`);
      const date = new Date(`${entry.lastmod}T00:00:00Z`);
      assert.ok(!Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === entry.lastmod, `invalid calendar date for ${entry.loc}`);
    }

    const robots = await get(robotsUrl, userAgent);
    const robotsType = robots.response.headers.get('content-type') ?? '';
    assert.match(robotsType, /(?:text\/plain|text\/.*)/i, 'robots.txt must be served as text');
    assert.match(robots.body, /^\s*User-agent:\s*\*/im, 'robots.txt must include a global user-agent group');
    assert.match(robots.body, /^\s*Allow:\s*\//im, 'robots.txt must allow public crawling');
    const expectedSitemapLine = 'sitemap: ' + new URL('/sitemap.xml', SITE_ORIGIN).href;
    assert.ok(
      robots.body.split(/\r?\n/).some((line) => line.trim().toLowerCase() === expectedSitemapLine),
      'robots.txt must point to the canonical live sitemap',
    );
    parsed.push({ label, count: xml.urls.length, bodyLength: sitemap.body.length });
  }

  assert.equal(parsed[0].count, parsed[1].count, 'browser-like and Googlebot sitemap URL counts must match');
  console.log(`LIVE SITEMAP CHECK PASSED: ${parsed[0].count} unique public URLs; XML, MIME type, canonical host, lastmod, robots directives and both User-Agent responses verified.`);
} finally {
  await browser.close();
}

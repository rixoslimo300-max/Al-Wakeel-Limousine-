import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const TARGET_URL = 'https://alwakeel-limousine.com/destinations/alexandria-borg-el-arab-airport/';
const OUT = 'artifacts/airport-guide-visual-audit';
const browser = await chromium.launch({ headless: true });
const results = [];
const failures = [];

async function inspectViewport(name, viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const pageErrors = [];
  const failedRequests = [];
  let closingContext = false;
  page.on('pageerror', error => pageErrors.push(String(error).slice(0, 300)));
  page.on('requestfailed', request => {
    // Playwright may abort still-open analytics/script requests when the
    // viewport context is deliberately closed after the audit. Those teardown
    // cancellations are not failed page loads; keep recording every failure
    // that occurs during navigation, rendering, scrolling and screenshots.
    if (closingContext) return;
    if (new URL(request.url()).origin === new URL(TARGET_URL).origin) {
      failedRequests.push({ url: request.url(), error: request.failure()?.errorText || 'request failed' });
    }
  });

  const response = await page.goto(TARGET_URL, { waitUntil: 'domcontentloaded', timeout: 45000 });
  if (!response || !response.ok()) {
    failures.push({ viewport: name, kind: 'page-response', status: response?.status() ?? null });
  }

  await page.waitForLoadState('load', { timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(300);

  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
    const step = Math.max(500, Math.floor(window.innerHeight * 0.75));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise(resolve => setTimeout(resolve, 120));
    }
    window.scrollTo(0, 0);
    await new Promise(resolve => setTimeout(resolve, 500));
    await Promise.all([...document.images].map(image => image.decode().catch(() => undefined)));
  });

  const inventory = await page.evaluate(() => {
    const headingFor = (image) => {
      const section = image.closest('section, article, [data-section]');
      if (section) {
        const heading = section.querySelector('h1,h2,h3,h4');
        if (heading?.textContent?.trim()) return heading.textContent.trim();
      }
      let node = image.parentElement;
      while (node && node !== document.body) {
        const previous = node.previousElementSibling;
        const heading = previous?.matches('h1,h2,h3,h4') ? previous : previous?.querySelector('h1,h2,h3,h4');
        if (heading?.textContent?.trim()) return heading.textContent.trim();
        node = node.parentElement;
      }
      return '';
    };
    return {
      title: document.title,
      viewport: { width: innerWidth, height: innerHeight },
      pageHeight: document.documentElement.scrollHeight,
      h1: [...document.querySelectorAll('h1')].map(node => node.textContent.trim()),
      images: [...document.images].map((image, index) => {
        const rect = image.getBoundingClientRect();
        return {
          index,
          src: image.currentSrc || image.src,
          alt: image.getAttribute('alt'),
          loaded: image.complete && image.naturalWidth > 0,
          naturalWidth: image.naturalWidth,
          naturalHeight: image.naturalHeight,
          renderedWidth: Math.round(rect.width),
          renderedHeight: Math.round(rect.height),
          top: Math.round(rect.top + scrollY),
          sectionHeading: headingFor(image),
          loading: image.loading,
          objectFit: getComputedStyle(image).objectFit
        };
      }),
      backgroundImages: [...document.querySelectorAll('*')].flatMap((node, index) => {
        const value = getComputedStyle(node).backgroundImage;
        if (!value || value === 'none') return [];
        const rect = node.getBoundingClientRect();
        return [{ index, backgroundImage: value, width: Math.round(rect.width), height: Math.round(rect.height), top: Math.round(rect.top + scrollY) }];
      }).filter(item => item.width > 0 && item.height > 0),
      h2: [...document.querySelectorAll('h2')].map(node => node.textContent.trim()).filter(Boolean),
      destinationVisuals: [...document.querySelectorAll('figure[data-destination-visual]')].map((figure) => {
        const image = figure.querySelector('img');
        const section = figure.closest('article, section');
        return {
          src: image?.currentSrc || image?.src || '',
          alt: image?.getAttribute('alt'),
          loaded: Boolean(image && image.complete && image.naturalWidth > 0),
          sectionHeading: section?.querySelector('h2')?.textContent?.trim() || '',
          top: Math.round(figure.getBoundingClientRect().top + scrollY)
        };
      }),
      quickNavigation: (() => {
        const nav = document.querySelector('nav[aria-label="محتويات دليل مطار برج العرب"]');
        const pricing = document.querySelector('[aria-label="الفئات والأسعار"]');
        const links = nav ? [...nav.querySelectorAll('a[href^="#"]')] : [];
        return {
          present: Boolean(nav),
          top: nav ? Math.round(nav.getBoundingClientRect().top + scrollY) : null,
          beforePricing: Boolean(nav && pricing && nav.compareDocumentPosition(pricing) & Node.DOCUMENT_POSITION_FOLLOWING),
          brokenAnchors: links.filter(link => !document.getElementById(decodeURIComponent(link.getAttribute('href').slice(1)))).map(link => link.getAttribute('href'))
        };
      })()
    };
  });

  // The audit runs against production on pull-request branches, before the
  // proposed UI is deployed. Enforce placement only during an explicit
  // post-deployment verification (REQUIRE_EARLY_NAV=1).
  if (process.env.REQUIRE_EARLY_NAV === '1' &&
      (!inventory.quickNavigation.present || !inventory.quickNavigation.beforePricing || inventory.quickNavigation.brokenAnchors.length)) {
    failures.push({ viewport: name, kind: 'quick-navigation', details: inventory.quickNavigation });
  }
  const brokenImages = inventory.images.filter(image => !image.loaded && image.renderedWidth > 0 && image.renderedHeight > 0);
  const missingAlt = inventory.images.filter(image => image.alt === null);
  if (process.env.REQUIRE_DESTINATION_VISUALS === '1') {
    const visualSections = new Set(inventory.destinationVisuals.map((visual) => visual.sectionHeading).filter(Boolean));
    const visualSources = inventory.destinationVisuals.map((visual) => visual.src);
    const duplicateVisualSources = visualSources.filter((src, index) => visualSources.indexOf(src) !== index);
    const visualFailures = {
      count: inventory.destinationVisuals.length,
      distinctSections: visualSections.size,
      unloaded: inventory.destinationVisuals.filter((visual) => !visual.loaded),
      missingAlt: inventory.destinationVisuals.filter((visual) => !visual.alt?.trim()),
      duplicateVisualSources
    };
    if (
      inventory.destinationVisuals.length < 4 ||
      visualSections.size < 4 ||
      visualFailures.unloaded.length ||
      visualFailures.missingAlt.length ||
      duplicateVisualSources.length
    ) {
      failures.push({ viewport: name, kind: 'destination-visual-distribution', details: visualFailures });
    }
  }
  if (brokenImages.length) failures.push({ viewport: name, kind: 'broken-images', images: brokenImages });
  if (pageErrors.length) failures.push({ viewport: name, kind: 'page-errors', errors: pageErrors });
  if (failedRequests.length) failures.push({ viewport: name, kind: 'same-origin-request-failures', requests: failedRequests });
  results.push({ viewport: name, ...inventory, brokenImages, missingAlt, pageErrors, failedRequests });

  await mkdir(OUT, { recursive: true });
  await page.screenshot({ path: `${OUT}/borg-el-arab-${name}.png`, fullPage: true, animations: 'disabled' });
  await writeFile(`${OUT}/borg-el-arab-${name}.json`, JSON.stringify(results.at(-1), null, 2));
  closingContext = true;
  await context.close();
}

await inspectViewport('mobile-360', { width: 360, height: 800 });
await inspectViewport('mobile-390', { width: 390, height: 844 });
await inspectViewport('mobile-430', { width: 430, height: 932 });
await inspectViewport('desktop', { width: 1440, height: 1000 });
await writeFile(`${OUT}/summary.json`, JSON.stringify({ url: TARGET_URL, generatedAt: new Date().toISOString(), results, failures }, null, 2));
console.log(JSON.stringify({
  url: TARGET_URL,
  viewports: results.map(result => ({
    viewport: result.viewport,
    pageHeight: result.pageHeight,
    h1Count: result.h1.length,
    imageCount: result.images.length,
    brokenImages: result.brokenImages.length,
    missingAlt: result.missingAlt.length,
    pageErrors: result.pageErrors.length,
    sameOriginRequestFailures: result.failedRequests.length,
    images: result.images.map(image => ({
      src: image.src, loaded: image.loaded, alt: image.alt,
      top: image.top, sectionHeading: image.sectionHeading,
      renderedWidth: image.renderedWidth, renderedHeight: image.renderedHeight
    })),
    destinationVisuals: result.destinationVisuals
  })),
  failures
}, null, 2));
await browser.close();
if (failures.length) process.exit(1);

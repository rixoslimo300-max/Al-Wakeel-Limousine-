import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import {
  ALL_SERVICE_SLUGS,
  COMPANY_PAGE_SEO,
  HOME_SEO,
  SECTION_PAGE_SEO,
  SERVICE_SEO_CATALOG,
  ServiceCategorySlug,
  type PageSeoEntry,
  buildHomeSchemaGraph,
  buildServiceCategorySchemaGraph,
  parseServiceSlugFromLocation,
  resolveSiteOrigin,
} from './src/data/seoCatalog.ts';
import { SERVICE_FAQ_ITEMS } from './src/data/serviceFaqs.ts';
import { SERVICE_CATEGORY_STATIC_COPY } from './src/data/serviceCategoryEditorial.ts';
import { buildDestinationSchemaGraph } from './src/data/destinationSchema.ts';
import { pageContent, policyDetails, type PolicyDetailSlug } from './src/data/companyPageContent.ts';
import { PWA_WORKER_FILE, PWA_CACHE_ID, PWA_CLEANUP_SCRIPT_PATH, PWA_MESSAGING_WORKER_PATH } from './src/lib/pwa';
import {
  DESTINATION_PAGES,
  DESTINATION_PAGE_SLUGS,
  DESTINATIONS_HUB,
  QUOTE_LINE_AR,
  approvedFareForRoute,
  type DestinationPageSlug,
} from './src/data/destinationPages';
import {
  INSTALL_SHARE_DESCRIPTION,
  INSTALL_SHARE_IMAGE_ALT,
  INSTALL_SHARE_IMAGE_HEIGHT,
  INSTALL_SHARE_IMAGE_PATH,
  INSTALL_SHARE_IMAGE_WIDTH,
  INSTALL_PAGE_TITLE,
  INSTALL_SHARE_PATH,
  INSTALL_SHARE_TITLE,
} from './config/install-share.mjs';

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(value: string): string {
  return escapeHtmlAttr(value).replace(/'/g, '&#39;');
}

// Each page ships its own copy, its single H1 and its internal links as ordinary
// HTML, beside the React mount point, so a crawler reads them without running
// JavaScript. A <noscript> block is not part of the document a crawler parses,
// which is why the copy used to be invisible to Google: it sat inside one and
// the pages it linked to were never discovered.
//
// The copy is hidden from the first paint by an inline display:none. Left
// visible, it paints as a full screen of Arabic paragraphs on every load until
// the bundle arrives, which customers see as a flash (reported again on
// 31 Dec 2026 after the block had been made visible on purpose). It is still
// real HTML in the document, and two things bring it back when it is needed:
// the <noscript> style that travels with it (scripting off) and
// public/boot-recovery.js, which reveals it when the app entry module fails to
// load or the app never boots. src/main.tsx removes the block before React
// paints, so the document keeps exactly one H1.
const STATIC_SEO_START = '<!--aw-static-seo-->';
const STATIC_SEO_END = '<!--/aw-static-seo-->';
const STATIC_SEO_NOSCRIPT_STYLE = '<noscript><style>#aw-static-seo-content{display:block !important}</style></noscript>';
const STATIC_SEO_BLOCK_PATTERN = /<!--aw-static-seo-->[\s\S]*?<!--\/aw-static-seo-->/;

function renderStaticSeoBlock(content: string, attributes = ''): string {
  return STATIC_SEO_START
    + STATIC_SEO_NOSCRIPT_STYLE
    + '<div id="aw-static-seo-content" class="aw-static-seo-content" style="display:none"' + attributes + '>'
    + content + '</div>'
    + STATIC_SEO_END;
}

function injectStaticSeoContent(baseHtml: string, content: string): string {
  const rootPattern = /<div id="root"><\/div>/i;
  if (!rootPattern.test(baseHtml)) {
    throw new Error('SEO prerender could not find the #root mount point in index.html');
  }
  if (!/<h1(?:\s[^>]*)?>[\s\S]*?<\/h1>/i.test(content)) {
    throw new Error('SEO prerender content is missing its H1');
  }

  // React owns #root and createRoot() must never receive prerendered SEO markup
  // as if it were application state, so the block sits outside that root.
  return baseHtml.replace(
    rootPattern,
    () => '<div id="root"></div>' + renderStaticSeoBlock(content)
  );
}

function injectHomeSeoHtml(baseHtml: string, siteOrigin: string): string {
  const pageUrl = siteOrigin + '/';
  const schemaJson = JSON.stringify(
    buildHomeSchemaGraph(siteOrigin),
    null,
    2
  );
  let html = baseHtml;
  const replacements: Array<[RegExp, string]> = [
    [/<title>[\s\S]*?<\/title>/i, '<title>' + escapeHtmlText(HOME_SEO.title) + '</title>'],
    [/<meta\s+name="description"[^>]*>/i, '<meta name="description" content="' + escapeHtmlAttr(HOME_SEO.metaDescription) + '" />'],
    [/<link\s+rel="canonical"[^>]*>/i, '<link rel="canonical" href="' + escapeHtmlAttr(pageUrl) + '" />'],
    [/<meta\s+property="og:title"[^>]*>/i, '<meta property="og:title" content="' + escapeHtmlAttr(HOME_SEO.ogTitle) + '" />'],
    [/<meta\s+property="og:description"[^>]*>/i, '<meta property="og:description" content="' + escapeHtmlAttr(HOME_SEO.ogDescription) + '" />'],
    [/<meta\s+property="og:url"[^>]*>/i, '<meta property="og:url" content="' + escapeHtmlAttr(pageUrl) + '" />'],
    [/<meta\s+name="twitter:title"[^>]*>/i, '<meta name="twitter:title" content="' + escapeHtmlAttr(HOME_SEO.ogTitle) + '" />'],
    [/<meta\s+name="twitter:description"[^>]*>/i, '<meta name="twitter:description" content="' + escapeHtmlAttr(HOME_SEO.ogDescription) + '" />'],
  ];
  for (const [pattern, replacement] of replacements) {
    if (pattern.test(html)) html = html.replace(pattern, replacement);
  }
  html = html.replace(
    /<script[^>]*id="al-wakeel-schema-ld"[^>]*>[\s\S]*?<\/script>/i,
    '<script id="al-wakeel-schema-ld" type="application/ld+json">' + schemaJson + '</script>'
  );
  return html;
}

function buildHomeStaticSeoContent(): string {
  const services = ALL_SERVICE_SLUGS.map((slug) => {
    const entry = SERVICE_SEO_CATALOG[slug];
    return '<section><h2><a href="' + escapeHtmlAttr(entry.path + '/') + '">' + escapeHtmlText(entry.nameAr) + '</a></h2><p>' + escapeHtmlText(entry.metaDescription) + '</p></section>';
  }).join('');
  const context = [
    'تنطلق خدمات الوكيل من الإسكندرية إلى مطار الإسكندرية الدولي المعروف سابقًا بمطار برج العرب، ومطارات القاهرة وسفنكس والعلمين الدولي (DBB)، والساحل الشمالي، إضافة إلى الرحلات الخاصة بين المدن والوجهات المتاحة حسب الطلب.',
    'تتنوع فئات الخدمة بين السيدان والبريميوم والميني فان والميني فان الفخمة والفان. تختلف حدود السعة بين الفئات، ويجب تسجيل عدد الركاب والحقائب معًا قبل إرسال الطلب حتى يتم اختيار الفئة الملائمة.',
    'يظهر السعر عندما يكون المسار مدرجًا ضمن الأسعار المعتمدة. أما المسارات أو الترتيبات غير المدرجة فتخضع لمراجعة التفاصيل وإرسال عرض سعر قبل تأكيد الحجز.',
    'يحجز العميل فئة الخدمة المناسبة، ولا يضمن اختيار الفئة موديل سيارة بعينه. تحدد الشركة السيارة الفعلية وفق السعة والتوافر ومتطلبات الرحلة، ويثبت أي تخصيص خاص عند تأكيد الحجز.',
    'يقع مكتب الوكيل الحالي في أبراج قمراية – رشدي – طريق الجيش – الإسكندرية، وهو عنوان استقبال ومراسلات الشركة المعتمد حاليًا.',
    'الموقع مخصص لإرسال طلب الحجز ومراجعته، ولا يجمع مدفوعات إلكترونية مقدمة حاليًا. يبدأ التأكيد بعد مراجعة الشركة للطلب والاتفاق على تفاصيل التنفيذ.'
  ].map((p) => '<p>' + escapeHtmlText(p) + '</p>').join('');
  const destinationLinks = DESTINATION_PAGE_SLUGS.map((slug) => {
    const entry = DESTINATION_PAGES[slug];
    return '<li><a href="/destinations/' + escapeHtmlAttr(slug) + '/">' + escapeHtmlText(entry.h1) + '</a><p>' + escapeHtmlText(entry.description) + '</p></li>';
  }).join('');
  const destinations = '<section><h2>دليل الوجهات والمسارات</h2><ul>' + destinationLinks + '</ul></section>';
  // The four menu section pages are their own pages; the no-JS fallback links
  // them so a crawler that never runs React can still reach them from the home
  // page instead of finding them only in the sitemap.
  const sectionPages = [
    { href: '/airport-transfers/', label: 'انتقالات المطارات' },
    { href: '/services/', label: 'فئات خدمة الليموزين' },
    { href: '/daily-rental/', label: 'التأجير اليومي مع سائق' },
    { href: '/contact/', label: 'التواصل مع مكتب الحجز' },
  ].map((page) => '<li><a href="' + escapeHtmlAttr(page.href) + '">' + escapeHtmlText(page.label) + '</a></li>').join('');
  const sections = '<section><h2>صفحات الخدمة</h2><ul>' + sectionPages + '</ul></section>';
  return '<main class="aw-static-seo-content" lang="ar" dir="rtl"><h1>' + escapeHtmlText(HOME_SEO.h1) + '</h1><p>' + escapeHtmlText(HOME_SEO.metaDescription) + '</p>' + context + destinations + '<h2>فئات خدمة الليموزين</h2>' + services + sections + '<p>للاطلاع على تفاصيل الشركة والخدمات، يمكنك زيارة <a href="/about/">من نحن</a> أو <a href="/company-policy/">سياسة الشركة وشروط الخدمة</a>.</p></main>';
}

function buildServiceStaticSeoContent(slug: ServiceCategorySlug): string {
  const entry = SERVICE_SEO_CATALOG[slug];
  const paragraphs = SERVICE_CATEGORY_STATIC_COPY[slug]
    .map((paragraph) => '<p>' + escapeHtmlText(paragraph) + '</p>')
    .join('');
  // The visible category page and FAQPage schema both use SERVICE_FAQ_ITEMS.
  // Reuse that exact catalog here so crawlers receive the same questions and answers.
  const categoryFaqs = SERVICE_FAQ_ITEMS[slug];
  if (!Array.isArray(categoryFaqs) || categoryFaqs.length === 0) {
    throw new Error('Missing canonical service FAQ content for category: ' + slug);
  }
  const faqs = categoryFaqs.map((faq) =>
    '<section><h2>' + escapeHtmlText(faq.questionAr) + '</h2><p>' + escapeHtmlText(faq.answerAr) + '</p></section>'
  ).join('');
  const related = ALL_SERVICE_SLUGS.filter((item) => item !== slug).map((item) => {
    const sibling = SERVICE_SEO_CATALOG[item];
    return '<li><a href="' + escapeHtmlAttr(sibling.path + '/') + '">' + escapeHtmlText(sibling.nameAr) + '</a></li>';
  }).join('');
  const decisionLinks = '<li><a href="/destinations/">الوجهات والأسعار المعتمدة</a></li><li><a href="/destinations/alexandria-borg-el-arab-airport/">ليموزين مطار برج العرب</a></li><li><a href="/destinations/alexandria-cairo-airport/">توصيل واستقبال مطار القاهرة</a></li><li><a href="/destinations/alexandria-sphinx-airport/">سيارة خاصة إلى مطار سفنكس</a></li><li><a href="/destinations/alexandria-alamein-airport/">ليموزين مطار العلمين DBB</a></li><li><a href="/destinations/alexandria-cairo-city/">سيارة خاصة من الإسكندرية إلى القاهرة</a></li><li><a href="/about/">عن الوكيل لخدمات الليموزين</a></li><li><a href="/passengers-luggage/">الركاب والأمتعة</a></li>';
  return '<main class="aw-static-seo-content" lang="ar" dir="rtl"><h1>' + escapeHtmlText(entry.seoTitle) + '</h1><p>' + escapeHtmlText(entry.metaDescription) + '</p>' + paragraphs + '<h2>أسئلة شائعة عن ' + escapeHtmlText(entry.nameAr) + '</h2>' + faqs + '<p><a href="/book/">ابدأ طلب الحجز</a> أو ارجع إلى <a href="/">الصفحة الرئيسية</a>.</p><h2>صفحات تساعدك على القرار</h2><ul>' + decisionLinks + '</ul><h2>فئات أخرى</h2><ul>' + related + '</ul></main>';
}

function buildCompanyStaticSeoContent(slug: string, entry: PageSeoEntry): string {
  const isPolicyIndex = slug === 'company-policy';
  const detail = !isPolicyIndex && slug in policyDetails
    ? policyDetails[slug as PolicyDetailSlug]
    : null;
  const general = slug in pageContent
    ? pageContent[slug as keyof typeof pageContent]
    : null;
  const pageTitle = isPolicyIndex ? entry.title : detail?.title || general?.title || entry.title;
  const intro = isPolicyIndex
    ? 'وضوح التفاصيل هو بداية كل تجربة مميزة. تعرّف على الإطار الذي ينظم طلب الخدمة وتأكيد الرحلة والتعامل مع مختلف تفاصيلها، من إدخال بيانات المسار وحتى مراجعة التكلفة وتأكيد التنفيذ.'
    : detail?.intro || general?.intro || entry.description;
  const sections = detail?.sections || general?.sections || [];
  const sectionHtml = sections.map(([heading, body]) =>
    '<section><h2>' + escapeHtmlText(heading) + '</h2><p>' + escapeHtmlText(body) + '</p></section>'
  ).join('');
  const sources = slug === 'el-alamein-airport'
    ? '<section aria-label="مصادر معلومات المطار"><h2>مصادر المعلومات</h2><ul>' + pageContent['el-alamein-airport'].sources.map((source) => '<li><a href="' + escapeHtmlAttr(source.href) + '" target="_blank" rel="noopener noreferrer">' + escapeHtmlText(source.label) + '</a> — ' + escapeHtmlText(source.publisher) + ' (آخر مراجعة: ' + escapeHtmlText(source.checkedOn) + ')</li>').join('') + '</ul></section>'
    : '';
  const policySections = isPolicyIndex
    ? Object.entries(COMPANY_SEO)
        .filter(([key]) => !['about', 'vision', 'privacy-policy', 'company-policy', 'el-alamein-airport'].includes(key))
        .map(([key, item]) => '<section><h2><a href="/' + escapeHtmlAttr(key) + '/">' + escapeHtmlText(item.title) + '</a></h2><p>' + escapeHtmlText(item.description) + '</p></section>')
        .join('')
    : '';
  const links = Object.entries(COMPANY_SEO).filter(([key]) => key !== slug).map(([key, item]) =>
    '<li><a href="/' + escapeHtmlAttr(key) + '/">' + escapeHtmlText(item.title) + '</a></li>'
  ).join('');
  const bookingCta = slug === 'el-alamein-airport' ? '<p><a href="/destinations/alexandria-alamein-airport/">تفاصيل خدمة السيارة الخاصة من الإسكندرية إلى مطار العلمين أو الاستقبال من DBB</a></p>' : '';
  return '<main class="aw-static-seo-content" lang="ar" dir="rtl"><h1>' + escapeHtmlText(pageTitle) + '</h1><p>' + escapeHtmlText(intro) + '</p>' + sectionHtml + sources + bookingCta + policySections + '<nav aria-label="معلومات الشركة ذات الصلة"><h2>معلومات ذات صلة</h2><ul>' + links + '</ul></nav></main>';
}

function replaceTagAttr(
  html: string,
  pattern: RegExp,
  replacement: string
): string {
  return pattern.test(html) ? html.replace(pattern, replacement) : html;
}

function injectServiceCategorySeoHtml(
  baseHtml: string,
  slug: ServiceCategorySlug,
  siteOrigin: string
): string {
  const entry = SERVICE_SEO_CATALOG[slug];
  const pageUrl = `${siteOrigin}${entry.path}/`;
  const ogImageUrl = `${siteOrigin}${entry.ogImagePath}`;
  const faqs = (SERVICE_FAQ_ITEMS[slug] || []).map((item) => ({ question: item.questionAr, answer: item.answerAr }));
  const schemaJson = JSON.stringify(
    buildServiceCategorySchemaGraph(slug, siteOrigin, faqs),
    null,
    2
  );

  let html = baseHtml;
  html = replaceTagAttr(
    html,
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtmlAttr(entry.seoTitle)}</title>`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtmlAttr(entry.metaDescription)}" />`
  );
  html = replaceTagAttr(
    html,
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${escapeHtmlAttr(pageUrl)}" />`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtmlAttr(entry.ogTitle)}" />`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtmlAttr(entry.ogDescription)}" />`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${escapeHtmlAttr(pageUrl)}" />`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${escapeHtmlAttr(ogImageUrl)}" />`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image:alt" content="${escapeHtmlAttr(entry.ogImageAltAr)}" />`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeHtmlAttr(entry.ogTitle)}" />`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtmlAttr(entry.ogDescription)}" />`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image" content="${escapeHtmlAttr(ogImageUrl)}" />`
  );
  html = replaceTagAttr(
    html,
    /<script[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/i,
    `<script id="al-wakeel-schema-ld" type="application/ld+json">\n${schemaJson}\n    </script>`
  );

  return injectStaticSeoContent(html, buildServiceStaticSeoContent(slug));
}


function injectBookingSeoHtml(baseHtml: string, siteOrigin: string): string {
  const pageUrl = siteOrigin + '/book/';
  const imageUrl = siteOrigin + '/og/al-wakeel-home.jpg';
  const title = 'احجز تجربتك مع Al Wakeel Limousine | استمارة حجز مباشرة';
  const description =
    'حدد وجهتك وموعد رحلتك وعدد الركاب والحقائب، واستكشف فئة الليموزين المناسبة. استمارة حجز مباشرة لرحلات المطارات والتنقل الخاص من Al Wakeel Limousine.';
  let html = baseHtml;
  html = replaceTagAttr(html, /<title>[\s\S]*?<\/title>/i, '<title>' + escapeHtmlAttr(title) + '</title>');
  html = replaceTagAttr(html, /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, '<meta name="description" content="' + escapeHtmlAttr(description) + '" />');
  html = replaceTagAttr(html, /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, '<link rel="canonical" href="' + escapeHtmlAttr(pageUrl) + '" />');
  // The booking form is a conversion endpoint, not a search landing page.
  // Keep links crawlable while preventing a thin form-only page from entering the index.
  if (/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i.test(html)) {
    html = html.replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i, '<meta name="robots" content="noindex,follow" />');
  } else {
    html = html.replace('</head>', `    <meta name="robots" content="noindex,follow" />\n  </head>`);
  }
  html = replaceTagAttr(html, /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i, '<meta property="og:type" content="website" />');
  html = replaceTagAttr(html, /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, '<meta property="og:title" content="' + escapeHtmlAttr(title) + '" />');
  html = replaceTagAttr(html, /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, '<meta property="og:description" content="' + escapeHtmlAttr(description) + '" />');
  html = replaceTagAttr(html, /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, '<meta property="og:url" content="' + escapeHtmlAttr(pageUrl) + '" />');
  html = replaceTagAttr(html, /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, '<meta property="og:image" content="' + escapeHtmlAttr(imageUrl) + '" />');
  html = replaceTagAttr(html, /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i, '<meta property="og:image:alt" content="مشهد سينمائي لخدمة الليموزين التنفيذي من Al Wakeel Limousine" />');
  html = replaceTagAttr(html, /<meta\s+name="twitter:card"\s+content="[^"]*"\s*\/?>/i, '<meta name="twitter:card" content="summary_large_image" />');
  html = replaceTagAttr(html, /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, '<meta name="twitter:title" content="' + escapeHtmlAttr(title) + '" />');
  html = replaceTagAttr(html, /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, '<meta name="twitter:description" content="' + escapeHtmlAttr(description) + '" />');
  html = replaceTagAttr(html, /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i, '<meta name="twitter:image" content="' + escapeHtmlAttr(imageUrl) + '" />');
  return html;
}


/**
 * The install share link, `/install/`.
 *
 * The page renders the same install card as `/?install=1`, but it is its own
 * document so a crawler that never runs JavaScript (WhatsApp, Facebook,
 * LinkedIn, Telegram) reads this page's title, description and image instead
 * of the homepage's. The values come from config/install-share.mjs, which the
 * build gate reads too, so the published card cannot drift from the source.
 */
function injectInstallShareSeoHtml(baseHtml: string, siteOrigin: string): string {
  const pageUrl = siteOrigin + INSTALL_SHARE_PATH + '/';
  const imageUrl = siteOrigin + INSTALL_SHARE_IMAGE_PATH;
  const schemaJson = JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          '@id': pageUrl + '#webpage',
          url: pageUrl,
          name: INSTALL_SHARE_TITLE,
          description: INSTALL_SHARE_DESCRIPTION,
          inLanguage: 'ar-EG',
          isPartOf: { '@id': siteOrigin + '/#website' },
        },
      ],
    },
    null,
    2
  );

  let html = baseHtml;
  // The tab carries the one title suffix; the share card keeps its own hook.
  html = replaceTagAttr(html, /<title>[\s\S]*?<\/title>/i, '<title>' + escapeHtmlText(INSTALL_PAGE_TITLE) + '</title>');
  html = replaceTagAttr(
    html,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    '<meta name="description" content="' + escapeHtmlAttr(INSTALL_SHARE_DESCRIPTION) + '" />'
  );
  html = replaceTagAttr(
    html,
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    '<link rel="canonical" href="' + escapeHtmlAttr(pageUrl) + '" />'
  );
  // The install screen is a conversion step, not a landing page: keep it out of
  // the index while still letting a crawler follow its link back to the site.
  const robotsTag = '<meta name="robots" content="noindex,follow" />';
  html = /<meta\s+name="robots"[^>]*>/i.test(html)
    ? html.replace(/<meta\s+name="robots"[^>]*>/i, robotsTag)
    : html.replace('</head>', '    ' + robotsTag + '\n  </head>');
  html = replaceTagAttr(html, /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i, '<meta property="og:type" content="website" />');
  html = replaceTagAttr(
    html,
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    '<meta property="og:title" content="' + escapeHtmlAttr(INSTALL_SHARE_TITLE) + '" />'
  );
  html = replaceTagAttr(
    html,
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    '<meta property="og:description" content="' + escapeHtmlAttr(INSTALL_SHARE_DESCRIPTION) + '" />'
  );
  html = replaceTagAttr(
    html,
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    '<meta property="og:url" content="' + escapeHtmlAttr(pageUrl) + '" />'
  );
  html = replaceTagAttr(
    html,
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    '<meta property="og:image" content="' + escapeHtmlAttr(imageUrl) + '" />'
  );
  html = replaceTagAttr(
    html,
    /<meta\s+property="og:image:width"\s+content="[^"]*"\s*\/?>/i,
    '<meta property="og:image:width" content="' + INSTALL_SHARE_IMAGE_WIDTH + '" />'
  );
  html = replaceTagAttr(
    html,
    /<meta\s+property="og:image:height"\s+content="[^"]*"\s*\/?>/i,
    '<meta property="og:image:height" content="' + INSTALL_SHARE_IMAGE_HEIGHT + '" />'
  );
  html = replaceTagAttr(
    html,
    /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i,
    '<meta property="og:image:alt" content="' + escapeHtmlAttr(INSTALL_SHARE_IMAGE_ALT) + '" />'
  );
  html = replaceTagAttr(html, /<meta\s+name="twitter:card"\s+content="[^"]*"\s*\/?>/i, '<meta name="twitter:card" content="summary_large_image" />');
  html = replaceTagAttr(
    html,
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    '<meta name="twitter:title" content="' + escapeHtmlAttr(INSTALL_SHARE_TITLE) + '" />'
  );
  html = replaceTagAttr(
    html,
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    '<meta name="twitter:description" content="' + escapeHtmlAttr(INSTALL_SHARE_DESCRIPTION) + '" />'
  );
  html = replaceTagAttr(
    html,
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
    '<meta name="twitter:image" content="' + escapeHtmlAttr(imageUrl) + '" />'
  );
  html = replaceTagAttr(
    html,
    /<script[^>]*id="al-wakeel-schema-ld"[^>]*>[\s\S]*?<\/script>/i,
    '<script id="al-wakeel-schema-ld" type="application/ld+json">' + schemaJson + '</script>'
  );

  // Without JavaScript the install card cannot run, so the same page carries a
  // short, honest fallback that points at the site instead of an empty screen.
  return injectStaticSeoContent(
    html,
    '<main class="aw-static-seo-content" lang="ar" dir="rtl"><h1>' + escapeHtmlText(INSTALL_SHARE_TITLE) + '</h1>'
      + '<p>' + escapeHtmlText(INSTALL_SHARE_DESCRIPTION) + '</p>'
      + '<p>ثبّت التطبيق من قائمة المتصفح: في Chrome اختر «تثبيت التطبيق»، وفي iPhone أضفه من مشاركة ← إضافة إلى الشاشة الرئيسية.</p>'
      + '<p><a href="/">فتح موقع الوكيل ليموزين</a></p></main>'
  );
}

const PRIVATE_ROUTE_SEO: Record<string, { title: string }> = {
  'my-bookings': { title: 'حجوزاتي | الوكيل لخدمات الليموزين' },
};

function injectPrivateRouteRobotsHtml(baseHtml: string, slug: string, siteOrigin: string): string {
  const robotsTag = '<meta name="robots" content="noindex,nofollow" />';
  let html = /<meta\s+name="robots"[^>]*>/i.test(baseHtml)
    ? baseHtml.replace(/<meta\s+name="robots"[^>]*>/i, robotsTag)
    : baseHtml.replace('</head>', `  ${robotsTag}\n</head>`);

  // A private page is still its own page: it answers with its own tab title and a
  // self-referencing canonical instead of presenting itself as the homepage.
  const entry = PRIVATE_ROUTE_SEO[slug];
  if (entry) {
    const pageUrl = siteOrigin + '/' + slug + '/';
    const title = escapeHtmlAttr(entry.title);
    html = replaceTagAttr(html, /<title>[\s\S]*?<\/title>/i, '<title>' + title + '</title>');
    html = replaceTagAttr(html, /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, '<link rel="canonical" href="' + escapeHtmlAttr(pageUrl) + '" />');
    html = replaceTagAttr(html, /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, '<meta property="og:title" content="' + title + '" />');
    html = replaceTagAttr(html, /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, '<meta property="og:url" content="' + escapeHtmlAttr(pageUrl) + '" />');
  }
  return html;
}

// One source for a page's title and description: the same map the app reads, so
// the prerendered HTML and the running page cannot answer with two titles.
const COMPANY_SEO: Record<string, PageSeoEntry> = COMPANY_PAGE_SEO;

/** The menu entries that are pages of their own, not home-page sections. */
const SECTION_PAGES: Array<{
  path: string;
  title: string;
  description: string;
  staticSections: Array<{ heading: string; body: string }>;
}> = [
  {
    path: '/airport-transfers',
    ...SECTION_PAGE_SEO['/airport-transfers'],
    staticSections: [
      { heading: "حدد المطار من التذكرة لا من اسم المدينة", body: "تختلف وجهات المطارات في مسارات الحجز: مطار برج العرب هو مطار الإسكندرية الدولي، بينما مطار القاهرة وسفنكس والعلمين الدولي DBB مطارات مستقلة. ويُعرف DBB أيضًا بمطار الضبعة. راجع الاسم والرمز الظاهرين في تذكرتك قبل اختيار الوجهة؛ فاختيار مطار مختلف يغيّر المسار والتكلفة ونقطة الوصول." },
      { heading: "إذا كنت مسافرًا من الإسكندرية إلى المطار", body: "أدخل عنوان الاستلام الفعلي والوقت الذي تريد التحرك فيه، ولا تستخدم موعد إقلاع الطائرة باعتباره موعد السيارة. خطط للوصول إلى مبنى الركاب قبل الرحلة بوقت يسمح بإجراءات شركة الطيران والحقائب، واترك هامشًا لحركة الطريق. لا يوجد زمن قيادة واحد يصلح لكل أحياء الإسكندرية وكل المطارات." },
      { heading: "إذا كنت قادمًا وتحتاج سيارة من المطار", body: "أرسل اسم المطار ورمز الرحلة وشركة الطيران وموعد الوصول ومبنى الركاب متى كان محددًا. ثم اكتب عنوان النزول النهائي، سواء كان منزلًا أو فندقًا أو مقر عمل أو قرية ساحلية. هذه البيانات تميز بين استقبال صحيح وبين طلب لا يحدد سوى اسم المدينة." },
      { heading: "اختر الفئة وفق الركاب والحقائب معًا", body: "لا يكفي عدّ المقاعد؛ أدخل عدد الركاب وقطع الأمتعة وأحجام القطع الكبيرة. السيدان لها حد منشور يصل إلى ثلاثة ركاب وثلاث حقائب، وبريميوم لها تركيبات مختلفة، والميني فان والفان لهما حدود مستقلة. إذا كانت لديك عربة طفل أو معدات أو حقيبة غير معتادة، اذكرها قبل اعتماد الفئة." },
      { heading: "كيف تعرف السعر الذي ينطبق على رحلتك؟", body: "السعر المعروض يرتبط بالمطار والاتجاه وفئة الخدمة المحددة، ولا ينتقل تلقائيًا من مسار إلى آخر أو من السيدان إلى الفان. إذا كان المسار والفئة مدرجين يظهر السعر المعتمد في نموذج الحجز؛ وإذا لم تظهر قيمة، يراجع المكتب التفاصيل ويقدم عرضًا قبل التأكيد." },
      { heading: "ما البيانات التي تجعل طلبك قابلًا للتنفيذ؟", body: "جهّز التاريخ ووقت التحرك وعنوان البداية والنهاية وعدد الركاب والحقائب. وفي الاستقبال أضف رقم الرحلة وموعد الوصول والمبنى. أما الرحلات التي تتضمن أكثر من محطة أو عنوانًا خارج المدينة، فاذكر ترتيب التوقفات كاملًا حتى تتم مراجعة المسار بدل تسعير انتقال ناقص المعلومات." },
      { heading: "إرسال الطلب ليس تأكيدًا تلقائيًا", body: "بعد الإرسال تراجع الشركة التوافر والحمولة والعنوان والسعر وترتيبات الالتقاء، ثم تؤكد قبول الرحلة معك. إذا أردت الذهاب والعودة، أدخل موعد وبيانات كل اتجاه بصورة مستقلة؛ فكل اتجاه يحتاج مراجعة وتأكيدًا منفصلين ما لم يتم الاتفاق صراحة على ترتيب آخر." },
    ],
  },
  {
    path: '/services',
    ...SECTION_PAGE_SEO['/services'],
    staticSections: [
      { heading: "الفئة تصف الخدمة ولا تضمن موديلًا بعينه", body: "اختيارك في الموقع يكون لفئة الخدمة المناسبة، أما السيارة الفعلية فتتحدد وفق التوافر والسعة ومتطلبات الرحلة. صورة السيارة تساعدك على تصور الفئة، لكنها لا تعني تخصيص موديل محدد تلقائيًا. إذا كان لديك شرط لموديل أو تجهيز بعينه، اذكره قبل التأكيد وانتظر موافقة صريحة." },
      { heading: "سيدان مريحة: للرحلات الصغيرة والحمولة المحدودة", body: "تصل سعة السيدان المعلنة إلى ثلاثة ركاب وثلاث حقائب. تناسب انتقال فرد أو اثنين أو أسرة صغيرة عندما تكون الحقائب ضمن هذا الحد. إذا زاد عدد القطع أو كان بينها أمتعة كبيرة الحجم، فلا تعتمد على عدد المقاعد وحده؛ راجع بريميوم أو فئة أوسع قبل إرسال الطلب." },
      { heading: "بريميوم: تركيبات محددة لعدد الركاب والحقائب", body: "تقبل بريميوم ثلاث تركيبات معلنة: ثلاثة ركاب وأربع حقائب، أو أربعة ركاب وواحدة إلى ثلاث حقائب، أو خمسة ركاب وحقيبة واحدة. لذلك لا تعني إضافة مقعد أن أي عدد من الحقائب سيظل مناسبًا؛ أربعة ركاب وأربع حقائب مثلًا يتجاوزان الحد المنشور لهذه الفئة." },
      { heading: "ميني فان وميني فان فخمة: مساحة أكبر وطبيعة خدمة مختلفة", body: "لكل من الفئتين حدود سعة أساسية تصل إلى ثلاثة ركاب مع خمس حقائب، أو خمسة ركاب مع حقيبة واحدة. الفرق بينهما في مستوى الفئة وطبيعة التجهيز، وليس في السماح بحمولة غير محدودة. اختر وفق احتياج المساحة وطبيعة الرحلة، واذكر أي قطعة كبيرة تحتاج إلى مساحة خاصة." },
      { heading: "فان للمجموعات والحمولات الأكبر", body: "فئة Van مخصصة للمجموعات حتى عشرة ركاب وعشر حقائب وفق الحد المنشور. إذا زاد العدد أو كانت الأمتعة كبيرة أو غير معتادة، أرسل وصفًا واضحًا قبل اعتماد الطلب؛ فقد تحتاج الرحلة إلى ترتيب مختلف. لا تفترض أن تجاوز الحد يمكن حله بمجرد توفر مقاعد إضافية." },
      { heading: "السعر يتبع المسار والفئة لا اسم السيارة", body: "السعر المعتمد يظهر للمسارات والفئات المسعّرة في النظام. لا يجوز نقل سعر السيدان إلى بريميوم أو الميني فان أو الفان، كما لا ينتقل سعر المطار إلى عنوان داخل المدينة. إذا لم تظهر قيمة للفئة المطلوبة، اطلب عرض سعر بعد إدخال الحمولة والعنوان والموعد." },
      { heading: "راجع بيانات الحمولة قبل تأكيد الحجز", body: "أدخل العدد الفعلي للركاب والحقائب، وميّز بين حقيبة يد وحقيبة سفر كبيرة، واذكر عربات الأطفال أو معدات العمل. بعد إرسال الطلب تراجع الشركة ملاءمة الفئة والتوافر والسعر، ولا يصبح الحجز مؤكدًا إلا بعد قبول الشركة والاتفاق على تفاصيل التنفيذ." },
    ],
  },
  {
    path: '/daily-rental',
    ...SECTION_PAGE_SEO['/daily-rental'],
    staticSections: [
      { heading: "متى تختار سيارة بسائق لعدة ساعات؟", body: "التأجير اليومي يناسب جدولًا يحتوي على أكثر من مشوار أو اجتماع أو زيارة خلال اليوم، عندما تحتاج إلى سيارة وسائق لفترة ممتدة داخل الإسكندرية. أما إذا كانت حاجتك انتقالًا واحدًا من عنوان إلى مطار أو مدينة أخرى، فصفحة المسار المنفرد أدق من اختيار باقة يومية لا تحتاجها." },
      { heading: "باقة 8 ساعات وباقة 12 ساعة", body: "توجد باقة تصل إلى 8 ساعات و120 كيلومترًا، وأخرى تصل إلى 12 ساعة و150 كيلومترًا. اختيار الباقة لا يعتمد على الوقت وحده؛ بل يجب أن يناسب جدولك حد الساعات وحد المسافة معًا. راجع السعر المعتمد للباقة قبل إرسال الطلب، ولا تفترض أن تمديد أحد الحدين مشمول تلقائيًا." },
      { heading: "الساعات والمسافة شرطان متلازمان", body: "قد ينتهي جدولك قبل انتهاء الساعات لكنه يتجاوز حد الكيلومترات، أو يحدث العكس. لذلك اكتب المناطق التي ستزورها ورتبها بصورة واقعية، وقدّر المسافة الإجمالية لا المسافة بين أول نقطة وآخر نقطة فقط. التوقفات المتعددة قد تضيف مسافة حتى لو كانت مدة الانتظار قصيرة." },
      { heading: "كيف تجهز برنامج اليوم؟", body: "أرسل تاريخ الاستخدام ووقت البداية ونقطة التحرك والعناوين المتوقعة وعدد الركاب. إذا كانت هناك محطات متتابعة أو احتمال تغيير الجدول، اذكر ذلك من البداية. تحديد المناطق والوجهات يساعد المكتب على مراجعة ملاءمة الباقة بدل الاعتماد على وصف عام مثل «مشاوير طول اليوم»." },
      { heading: "ما الذي يحدث عند تجاوز حدود الباقة؟", body: "إذا كان الاستخدام المتوقع يتجاوز الساعات أو الكيلومترات المعلنة، أو يتضمن وجهات خارج نطاق الإسكندرية، فلا تفترض أن الزيادة داخلة في السعر الأساسي. أرسل التفاصيل قبل الحجز لمراجعة إمكانية التنفيذ والتكلفة الإضافية إن وجدت، ولا يعتمد أي تعديل مالي إلا بعد توضيحه وموافقتك." },
      { heading: "الفرق بين التأجير اليومي ورحلة المطار", body: "رحلة المطار لها نقطة بداية ووجهة واتجاه محدد، بينما الباقة اليومية تحسب استخدام السيارة خلال مدة ومسافة. لا تستخدم سعر رحلة مطار لتقدير يوم كامل، ولا تستخدم سعر الباقة اليومية لتقدير انتقال بين المحافظات. اختر نوع الطلب الذي يطابق طريقة استخدامك الفعلية." },
      { heading: "متى يصبح اليوم محجوزًا؟", body: "إرسال البيانات يتيح مراجعة الموعد والتوافر والمسار والفئة والباقة، لكنه لا يثبت السيارة تلقائيًا. يصبح الحجز مؤكدًا بعد قبول الشركة والاتفاق على المدة والمسافة والسعر ونقاط التحرك. إذا تغير البرنامج بعد التأكيد، أبلغ المكتب حتى يراجع أثر التعديل على التوافر والتكلفة." },
    ],
  },
  {
    path: '/contact',
    ...SECTION_PAGE_SEO['/contact'],
    staticSections: [
      { heading: "ابدأ ببيانات الرحلة الأساسية", body: "للحصول على رد مفيد، اكتب تاريخ الرحلة ووقت التحرك ونقطة البداية والوجهة النهائية وعدد الركاب والحقائب. لا تكتفِ باسم المحافظة إذا كان العنوان داخل حي أو قرية؛ اذكر الشارع أو المنشأة أو البوابة حتى يمكن مراجعة المسار الفعلي." },
      { heading: "في استقبال المطار أضف بيانات الطائرة", body: "أرسل اسم المطار كما في التذكرة ورقم الرحلة وشركة الطيران وموعد الوصول ومبنى الركاب إذا كان معلومًا. ثم اكتب عنوان النزول النهائي. وإذا تغير موعد الرحلة أو رقمها بعد إرسال الطلب، أبلغ المكتب بالتحديث حتى تتم مراجعة ترتيبات الاستقبال." },
      { heading: "العنوان التفصيلي يوفر مراجعات غير ضرورية", body: "في الإسكندرية، اكتب المنطقة والشارع ورقم العقار أو علامة واضحة. وفي القاهرة والجيزة اذكر الحي والشارع والوجهة النهائية. وفي الساحل اكتب اسم القرية والمرحلة والبوابة. اسم المدينة وحده لا يحدد دائمًا الطريق أو المسافة أو السعر الذي ينطبق على الرحلة." },
      { heading: "متى يكون نموذج الحجز هو الخيار الأنسب؟", body: "استخدم نموذج الحجز عندما تعرف المسار والموعد والحمولة وتريد اختيار فئة الخدمة ومراجعة السعر المعتمد. أما إذا كان العنوان غير واضح أو كانت الرحلة تتضمن توقفات أو متطلبات خاصة أو مسارًا غير مدرج، فتواصل مع المكتب لطلب مراجعة قبل اعتماد الطلب." },
      { heading: "افهم الفرق بين السعر والاتفاق النهائي", body: "إذا ظهر سعر في النموذج فهو مرتبط بالمسار والفئة والاتجاه المختارين. وإذا لم تظهر قيمة، فهذا يعني أن الطلب يحتاج إلى عرض سعر بعد مراجعة التفاصيل. وفي الحالتين لا يصبح الحجز مؤكدًا بمجرد إرسال النموذج أو الرسالة؛ يلزم قبول الشركة والاتفاق على التنفيذ." },
      { heading: "تعديل حجز قائم أو متابعة طلب سابق", body: "إذا كنت تتابع طلبًا قائمًا، أرسل رقم الحجز واسم العميل وتاريخ الرحلة لتحديد السجل الصحيح. وعند تعديل الموعد أو العنوان أو عدد الركاب والحقائب، وضح التغيير المطلوب وأرسله مبكرًا. يظل التعديل خاضعًا للتوافر ومراجعة أثره على السعر حتى تؤكده الشركة." },
      { heading: "مكتب الوكيل في الإسكندرية", body: "يقع مكتب الوكيل في أبراج قمراية بمنطقة رشدي على طريق الجيش في الإسكندرية. استخدم أزرار التواصل الموجودة بالموقع لبدء الاستفسار أو متابعة طلبك، واذكر رقم الحجز إذا كان لديك طلب سابق. وإذا كان استفسارك متعلقًا بزيارة المكتب، تواصل أولًا للتحقق من إمكانية استقبال الزيارة وترتيبها." },
    ],
  },
];

function injectSectionPageSeoHtml(baseHtml: string, page: { path: string; title: string; description: string; staticSections: Array<{ heading: string; body: string }> }, siteOrigin: string): string {
  const pageUrl = `${siteOrigin}${page.path}/`;
  const esc = escapeHtmlAttr;
  let html = baseHtml;
  const replacements: Array<[RegExp, string]> = [
    [/<title>[\s\S]*?<\/title>/i, `<title>${esc(page.title)}</title>`],
    [/<meta\s+name="description"[^>]*>/i, `<meta name="description" content="${esc(page.description)}" />`],
    [/<link\s+rel="canonical"[^>]*>/i, `<link rel="canonical" href="${esc(pageUrl)}" />`],
    [/<meta\s+property="og:type"[^>]*>/i, '<meta property="og:type" content="website" />'],
    [/<meta\s+property="og:title"[^>]*>/i, `<meta property="og:title" content="${esc(page.title)}" />`],
    [/<meta\s+property="og:description"[^>]*>/i, `<meta property="og:description" content="${esc(page.description)}" />`],
    [/<meta\s+property="og:url"[^>]*>/i, `<meta property="og:url" content="${esc(pageUrl)}" />`],
    [/<meta\s+property="og:image"[^>]*>/i, `<meta property="og:image" content="${esc(siteOrigin + '/og/al-wakeel-home.jpg')}" />`],
    [/<meta\s+name="twitter:card"[^>]*>/i, '<meta name="twitter:card" content="summary_large_image" />'],
    [/<meta\s+name="twitter:title"[^>]*>/i, `<meta name="twitter:title" content="${esc(page.title)}" />`],
    [/<meta\s+name="twitter:description"[^>]*>/i, `<meta name="twitter:description" content="${esc(page.description)}" />`],
    [/<meta\s+name="twitter:image"[^>]*>/i, `<meta name="twitter:image" content="${esc(siteOrigin + '/og/al-wakeel-home.jpg')}" />`],
  ];
  for (const [pattern, replacement] of replacements) {
    if (pattern.test(html)) html = html.replace(pattern, replacement);
    else html = html.replace('</head>', `  ${replacement}\n</head>`);
  }
  // Keep the static fallback in ordinary HTML for crawlers that do not execute
  // JavaScript; renderStaticSeoBlock keeps it hidden until React takes over.
  const sectionFallback = page.staticSections.map((section) =>
    '<section><h2>' + escapeHtmlText(section.heading) + '</h2><p>' + escapeHtmlText(section.body) + '</p></section>'
  ).join('');
  const sectionRelatedPages = [
    { href: '/', label: 'الصفحة الرئيسية' },
    { href: '/airport-transfers/', label: 'ليموزين المطارات' },
    { href: '/services/', label: 'فئات السيارات والخدمات' },
    { href: '/daily-rental/', label: 'التأجير اليومي مع سائق' },
    { href: '/destinations/', label: 'وجهات الرحلات من الإسكندرية' },
    { href: '/contact/', label: 'التواصل مع مكتب الحجز' },
    { href: '/about/', label: 'من نحن' },
    { href: '/company-policy/', label: 'سياسة الشركة وشروط الخدمة' },
  ].filter((item) => item.href !== page.path + '/')
    .map((item) => '<li><a href="' + escapeHtmlAttr(item.href) + '">' + escapeHtmlText(item.label) + '</a></li>')
    .join('');
  const sectionContent = '<h1>' + escapeHtmlText(page.title) + '</h1><p>' + escapeHtmlText(page.description) + '</p>'
    + sectionFallback
    + '<p><a href="/book/">ابدأ طلب الحجز بعد مراجعة تفاصيل رحلتك</a></p>'
    + '<nav aria-label="صفحات الوكيل ذات الصلة"><h2>استكشف خدمات ووجهات الوكيل</h2><ul>' + sectionRelatedPages + '</ul></nav>';
  const block = renderStaticSeoBlock(sectionContent, ' lang="ar" dir="rtl"');
  html = STATIC_SEO_BLOCK_PATTERN.test(html)
    ? html.replace(STATIC_SEO_BLOCK_PATTERN, () => block)
    : html.replace('</body>', () => block + '\n</body>');
  // The shared schema graph must describe this page and only this page: the
  // gate allows exactly one WebPage node and it has to match the canonical.
  const schemaMatch = /<script id="al-wakeel-schema-ld" type="application\/ld\+json">([\s\S]*?)<\/script>/i.exec(html);
  if (schemaMatch) {
    try {
      const graph = JSON.parse(schemaMatch[1]);
      const nodes = Array.isArray(graph['@graph']) ? graph['@graph'] : [graph];
      const kept = nodes.filter((node: Record<string, unknown>) => !['WebPage', 'BreadcrumbList'].includes(String(node['@type'])));
      const nextGraph = {
        ...graph,
        '@graph': [
          ...kept,
          {
            '@type': 'WebPage',
            '@id': `${pageUrl}#webpage`,
            url: pageUrl,
            name: page.title,
            description: page.description,
            inLanguage: 'ar-EG',
            isPartOf: { '@type': 'WebSite', name: 'الوكيل لخدمات الليموزين', url: `${siteOrigin}/` },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: `${siteOrigin}/` },
              { '@type': 'ListItem', position: 2, name: page.title, item: pageUrl },
            ],
          },
        ],
      };
      html = html.replace(schemaMatch[0], `<script id="al-wakeel-schema-ld" type="application/ld+json">${JSON.stringify(nextGraph)}</script>`);
    } catch {
      /* an unreadable graph is left untouched; the gate will say so */
    }
  }
  return html;
}

function injectCompanySeoHtml(baseHtml: string, slug: string, siteOrigin: string): string {
  const entry = COMPANY_SEO[slug];
  if (!entry) return baseHtml;
  const pageUrl = `${siteOrigin}/${slug}/`;
  const esc = escapeHtmlAttr;
  let html = baseHtml;
  const replacements: Array<[RegExp, string]> = [
    [/<title>[\s\S]*?<\/title>/i, `<title>${esc(entry.title)}</title>`],
    [/<meta\s+name="description"[^>]*>/i, `<meta name="description" content="${esc(entry.description)}" />`],
    [/<link\s+rel="canonical"[^>]*>/i, `<link rel="canonical" href="${esc(pageUrl)}" />`],
    [/<meta\s+property="og:type"[^>]*>/i, '<meta property="og:type" content="website" />'],
    [/<meta\s+property="og:title"[^>]*>/i, `<meta property="og:title" content="${esc(entry.title)}" />`],
    [/<meta\s+property="og:description"[^>]*>/i, `<meta property="og:description" content="${esc(entry.description)}" />`],
    [/<meta\s+property="og:url"[^>]*>/i, `<meta property="og:url" content="${esc(pageUrl)}" />`],
    [/<meta\s+name="twitter:title"[^>]*>/i, `<meta name="twitter:title" content="${esc(entry.title)}" />`],
    [/<meta\s+name="twitter:description"[^>]*>/i, `<meta name="twitter:description" content="${esc(entry.description)}" />`],

    [/<meta\s+property="og:locale"[^>]*>/i, '<meta property="og:locale" content="ar_EG" />'],
    [/<meta\s+property="og:site_name"[^>]*>/i, '<meta property="og:site_name" content="Al Wakeel Limousine" />'],
    [/<meta\s+property="og:image"[^>]*>/i, `<meta property="og:image" content="${esc(siteOrigin + '/og/al-wakeel-home.jpg')}" />`],
    [/<meta\s+name="twitter:card"[^>]*>/i, '<meta name="twitter:card" content="summary_large_image" />'],
    [/<meta\s+name="twitter:image"[^>]*>/i, `<meta name="twitter:image" content="${esc(siteOrigin + '/og/al-wakeel-home.jpg')}" />`],  ];
  for (const [pattern, replacement] of replacements) {
    if (pattern.test(html)) html = html.replace(pattern, replacement);
    else html = html.replace('</head>', `  ${replacement}\n</head>`);
  }
  const isCompanyOverviewPage = slug === 'about' || slug === 'vision';
  const breadcrumbItems = isCompanyOverviewPage
    ? [
        { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: `${siteOrigin}/` },
        { '@type': 'ListItem', position: 2, name: entry.title, item: pageUrl },
      ]
    : [
        { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: `${siteOrigin}/` },
        ...(['company-policy', 'el-alamein-airport'].includes(slug)
          ? []
          : [{ '@type': 'ListItem', position: 2, name: 'سياسة الشركة وشروط الخدمة', item: `${siteOrigin}/company-policy/` }]),
        { '@type': 'ListItem', position: ['company-policy', 'el-alamein-airport'].includes(slug) ? 2 : 3, name: entry.title, item: pageUrl },
      ];
  const homeSchema = buildHomeSchemaGraph(siteOrigin);
  const homeGraph = Array.isArray(homeSchema['@graph'])
    ? homeSchema['@graph'] as Array<Record<string, unknown>>
    : [];
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      ...homeGraph.filter((node) => node['@type'] !== 'WebPage'),
      ...(slug === 'el-alamein-airport' ? [
        {
          '@type': 'Airport', '@id': `${pageUrl}#airport`,
          name: 'مطار العلمين الدولي',
          alternateName: ['مطار الضبعة', 'El Alamein International Airport'],
          iataCode: 'DBB', icaoCode: 'HEAL',
        },
      ] : []),
      { '@type': 'WebPage', '@id': `${pageUrl}#webpage`, url: pageUrl, name: entry.title, description: entry.description, inLanguage: 'ar-EG', isPartOf: { '@id': `${siteOrigin}/#website` }, about: slug === 'el-alamein-airport' ? { '@id': `${pageUrl}#airport` } : { '@id': `${siteOrigin}/#organization` }, ...(slug === 'el-alamein-airport' ? { mainEntity: { '@id': `${pageUrl}#airport` } } : {}), breadcrumb: { '@id': `${pageUrl}#breadcrumb` } },
      { '@type': 'BreadcrumbList', '@id': `${pageUrl}#breadcrumb`, itemListElement: breadcrumbItems },
    ],
  };
  const schemaTag = `<script id="al-wakeel-schema-ld" type="application/ld+json">${JSON.stringify(schema)}</script>`;
  if (/<script[^>]*id="al-wakeel-schema-ld"[^>]*>[\s\S]*?<\/script>/i.test(html)) {
    html = html.replace(/<script[^>]*id="al-wakeel-schema-ld"[^>]*>[\s\S]*?<\/script>/i, schemaTag);
  } else {
    throw new Error('Company SEO prerender could not find the shared JSON-LD script in index.html');
  }
  return injectStaticSeoContent(html, buildCompanyStaticSeoContent(slug, entry));
}

function buildDestinationStaticSeoContent(slug: DestinationPageSlug): string {
  const entry = DESTINATION_PAGES[slug];
  const isBorgAirport = slug === 'alexandria-borg-el-arab-airport';
  const sectionVisuals: Record<number, { src: string; alt: string; caption: string; width: number; height: number }> = {
    1: {
      src: '/images/borg-airport-archive-event-2024-1.webp',
      alt: 'صورة أرشيفية لفعالية رسمية داخل صالة مبنى الركاب بمطار برج العرب في نوفمبر 2024؛ لا تمثل ترتيب الوصول الحالي.',
      caption: 'صورة أرشيفية من فعالية رسمية داخل مبنى الركاب — نوفمبر 2024. تُعرض للتوثيق التاريخي فقط، وليست خريطة لنقطة الاستقبال الحالية.',
      width: 1000,
      height: 667,
    },
    4: {
      src: '/illustrations/borg-airport-route-context.svg',
      alt: 'رسم تخطيطي غير مقياسي يوضح أن تحديد المسافة والمسار يبدأ من موقع المطار وينتهي بعنوان الوصول الفعلي عبر شبكة الطرق.',
      caption: 'رسم توضيحي غير مقياسي لفكرة تحديد المسار؛ لا يعرض طريقًا ملاحيًا أو مسافة أو زمن وصول.',
      width: 1200,
      height: 520,
    },
    6: {
      src: '/illustrations/borg-airport-pickup-process.svg',
      alt: 'رسم توضيحي لثلاث خطوات لتنسيق استقبال مطار برج العرب: إرسال بيانات الرحلة، مراجعة الطلب وتخصيص السيارة، ثم تأكيد نقطة اللقاء.',
      caption: 'خطوات تنسيق الاستقبال كما ينفذها المكتب بعد مراجعة تفاصيل الطلب.',
      width: 1200,
      height: 520,
    },
    7: {
      src: '/src/assets/images/fleet_toyota_corolla.webp',
      alt: 'سيارة تويوتا كورولا من أسطول الوكيل، مثال بصري على إحدى سيارات السيدان؛ تخصيص السيارة الفعلية يتحدد وفق الحجز والتوافر.',
      caption: 'مثال من أسطول الوكيل؛ لا يعني ظهور الصورة تخصيص الطراز نفسه لكل حجز.',
      width: 1200,
      height: 800,
    },
  };
  const sections = entry.sections.map((section, index) => {
    const table = section.table
      ? '<div class="mt-4 overflow-x-auto" role="region" aria-label="جدول المسافات قابل للتمرير أفقيًا" tabindex="0"><table><thead><tr><th scope="col">الوجهة</th><th scope="col">المسافة المرجعية</th><th scope="col">ملاحظة</th></tr></thead><tbody>'
        + section.table.map((item) => '<tr><th scope="row">' + escapeHtmlText(item.destination) + '</th><td>' + escapeHtmlText(item.distance) + '</td><td>' + escapeHtmlText(item.note || 'تقدير تقريبي') + '</td></tr>').join('')
        + '</tbody></table></div>'
      : '';
    const sectionSources = (section.sourceRefs || [])
      .map((sourceIndex) => {
        const source = entry.sources[sourceIndex];
        if (!source) return '';
        return '<li><a href="' + escapeHtmlAttr(source.href) + '" target="_blank" rel="noopener noreferrer">' + escapeHtmlText(source.label) + '</a><span> — ' + escapeHtmlText(source.publisher) + ' · تحقق ' + escapeHtmlText(source.checkedOn) + '</span></li>';
      })
      .join('');
    const sourceLinks = sectionSources
      ? '<ul aria-label="مصادر هذا القسم">' + sectionSources + '</ul>'
      : '';
    const visual = isBorgAirport ? sectionVisuals[index] : undefined;
    const visualFigure = visual
      ? '<figure data-destination-visual="' + index + '" class="mt-5 mx-auto max-w-3xl overflow-hidden rounded-xl border border-[#C9A96B]/20 bg-[#101010]"><img src="' + escapeHtmlAttr(visual.src) + '" alt="' + escapeHtmlAttr(visual.alt) + '" width="' + visual.width + '" height="' + visual.height + '" loading="lazy" decoding="async" class="block h-auto w-full"><figcaption class="px-3 py-2 text-xs leading-5 text-[#9A9A96]">' + escapeHtmlText(visual.caption) + '</figcaption></figure>'
      : '';
    return '<section id="destination-section-' + (index + 1) + '"><h2>' + escapeHtmlText(section.heading) + '</h2><p>' + escapeHtmlText(section.body) + '</p>' + table + sourceLinks + visualFigure + '</section>';
  }).join('');
  const destinationVisual = isBorgAirport
    ? '<section class="max-w-5xl mx-auto px-5 sm:px-8 mt-6" aria-label="إرشادات الانتقال من وإلى المطار"><div class="aw-arrival-steps" role="list" aria-label="ثلاث خطوات لتنسيق استقبال مطار برج العرب">'
      + '<div role="listitem"><span class="aw-arrival-step-index" aria-hidden="true">٠١</span><h2>بيانات الرحلة</h2><p>رقم الرحلة · الموعد · الركاب · الحقائب · العنوان</p></div>'
      + '<div role="listitem"><span class="aw-arrival-step-index" aria-hidden="true">٠٢</span><h2>مراجعة وتخصيص</h2><p>مراجعة الفئة والتوافر وتخصيص السيارة والسائق</p></div>'
      + '<div role="listitem"><span class="aw-arrival-step-index" aria-hidden="true">٠٣</span><h2>تأكيد اللقاء</h2><p>نقطة الالتقاء والتواصل وتأكيد التفاصيل قبل الوصول</p></div>'
      + '</div></section>'
    : '';
  const faqs = entry.faqs
    .map((faq, index) => '<section' + (isBorgAirport && index === 0 ? ' id="destination-faq"' : '') + '><h2>' + escapeHtmlText(faq.question) + '</h2><p>' + escapeHtmlText(faq.answer) + '</p></section>')
    .join('');
  const links = [
    ...entry.related.map((link) => ({ href: link.href, label: link.label })),
    { href: '/destinations/', label: 'كل الوجهات' },
    { href: '/about/', label: 'عن الوكيل' },
  ]
    .map((link) => '<li><a href="' + escapeHtmlAttr(link.href) + '">' + escapeHtmlText(link.label) + '</a></li>')
    .join('');
  const sources = entry.sources
    .map((source) => '<li><a href="' + escapeHtmlAttr(source.href) + '" target="_blank" rel="noopener noreferrer">' + escapeHtmlText(source.label) + '</a> — ' + escapeHtmlText(source.publisher) + ' (آخر مراجعة: ' + escapeHtmlText(source.checkedOn) + ')</li>')
    .join('');
  const latestSourceCheckedOn = entry.sources.reduce((latest, source) => source.checkedOn > latest ? source.checkedOn : latest, '');
  const sourceReviewSummary = isBorgAirport
    ? 'أعدّ الوكيل هذا الدليل مع فصل بيانات المطار المنشورة عن تفاصيل خدمة النقل. آخر مراجعة تحريرية شاملة: ' + escapeHtmlText(entry.editorialReviewedOn || 'غير محدد') + '؛ وآخر تحقق من المصادر المدرجة: ' + escapeHtmlText(latestSourceCheckedOn || 'غير محدد') + '.'
    : 'المعلومات الجغرافية والتعريفية في هذه الصفحة روجعت بالرجوع إلى المصادر التالية، وآخر مراجعة تحريرية بتاريخ ' + escapeHtmlText(latestSourceCheckedOn || 'غير محدد') + '.';
  const approved = approvedFareForRoute(entry.routeId);
  const fareLines = approved
    ? [
        '<li>سيدان مريحة: ' + (approved.sedanPrice !== null ? approved.sedanPrice + ' ج.م' : escapeHtmlText(QUOTE_LINE_AR)) + '</li>',
        '<li>بريميوم: ' + (approved.suvPrice !== null ? approved.suvPrice + ' ج.م' : escapeHtmlText(QUOTE_LINE_AR)) + '</li>',
      ].join('')
    : '<li>' + escapeHtmlText(QUOTE_LINE_AR) + '</li>';
  const quickNav = isBorgAirport
    ? '<nav aria-label="محتويات دليل مطار برج العرب"><div><h2>انتقل مباشرة إلى ما تحتاجه</h2><ol class="grid grid-cols-2 sm:grid-cols-3">'
      + entry.sections.map((section, index) => '<li><a href="#destination-section-' + (index + 1) + '">' + escapeHtmlText(section.heading) + '</a></li>').join('')
      + '<li><a href="#destination-faq">الأسئلة الشائعة</a></li></ol></div></nav>'
    : '';
  return (
    '<h1>' + escapeHtmlText(entry.h1) + '</h1>' +
    '<p>' + escapeHtmlText(entry.intro) + '</p>' +
    destinationVisual +
    quickNav +
    '<section aria-label="الفئات والأسعار"><ul>' + fareLines + '</ul></section>' +
    sections + faqs +
    '<p><a href="/book/">ابدأ طلب الحجز بعد تحديد الوجهة والفئة المناسبة</a></p>' +
    '<section aria-label="مصادر معلومات الوجهة"><h2>مصادر المعلومات</h2><p>' + sourceReviewSummary + '</p><ul>' + sources + '</ul></section>' +
    '<nav aria-label="صفحات ذات صلة"><ul>' + links + '</ul></nav>'
  );
}
function injectDestinationsHubSeoHtml(baseHtml: string, siteOrigin: string): string {
  const pageUrl = `${siteOrigin}/destinations/`;
  const ogImageUrl = `${siteOrigin}/og/al-wakeel-home.jpg`;
  let html = baseHtml;
  html = replaceTagAttr(html, /<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(DESTINATIONS_HUB.title)}</title>`);
  html = replaceTagAttr(html, /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escapeHtmlAttr(DESTINATIONS_HUB.description)}" />`);
  html = replaceTagAttr(html, /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${escapeHtmlAttr(pageUrl)}" />`);
  html = replaceTagAttr(html, /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escapeHtmlAttr(DESTINATIONS_HUB.ogTitle)}" />`);
  html = replaceTagAttr(html, /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escapeHtmlAttr(DESTINATIONS_HUB.ogDescription)}" />`);
  html = replaceTagAttr(html, /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${escapeHtmlAttr(pageUrl)}" />`);
  html = replaceTagAttr(html, /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${escapeHtmlAttr(ogImageUrl)}" />`);
  html = replaceTagAttr(html, /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image:alt" content="${escapeHtmlAttr(DESTINATIONS_HUB.h1)}" />`);
  html = replaceTagAttr(html, /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${escapeHtmlAttr(DESTINATIONS_HUB.ogTitle)}" />`);
  html = replaceTagAttr(html, /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${escapeHtmlAttr(DESTINATIONS_HUB.ogDescription)}" />`);
  html = replaceTagAttr(html, /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:image" content="${escapeHtmlAttr(ogImageUrl)}" />`);

  const homeSchema = buildHomeSchemaGraph(siteOrigin);
  const homeGraph = Array.isArray(homeSchema['@graph']) ? homeSchema['@graph'] as Array<Record<string, unknown>> : [];
  const itemList = DESTINATION_PAGE_SLUGS.map((slug, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: DESTINATION_PAGES[slug].h1,
    url: `${siteOrigin}/destinations/${slug}/`,
  }));
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      ...homeGraph.filter((node) => node['@type'] !== 'WebPage'),
      {
        '@type': 'WebPage',
        '@id': `${pageUrl}#webpage`,
        url: pageUrl,
        name: DESTINATIONS_HUB.title,
        description: DESTINATIONS_HUB.description,
        inLanguage: 'ar-EG',
        isPartOf: { '@id': `${siteOrigin}/#website` },
        about: { '@id': `${siteOrigin}/#organization` },
        breadcrumb: { '@id': `${pageUrl}#breadcrumb` },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${pageUrl}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: `${siteOrigin}/` },
          { '@type': 'ListItem', position: 2, name: 'الوجهات', item: pageUrl },
        ],
      },
      { '@type': 'ItemList', '@id': `${pageUrl}#destinations`, itemListElement: itemList },
    ],
  };
  const schemaTag = `<script id="al-wakeel-schema-ld" type="application/ld+json">${JSON.stringify(schema)}</script>`;
  if (/<script[^>]*id="al-wakeel-schema-ld"[^>]*>[\s\S]*?<\/script>/i.test(html)) {
    html = html.replace(/<script[^>]*id="al-wakeel-schema-ld"[^>]*>[\s\S]*?<\/script>/i, schemaTag);
  } else {
    throw new Error('Destinations hub prerender could not find the shared JSON-LD script in index.html');
  }
  const links = DESTINATION_PAGE_SLUGS
    .map((slug) => '<li><a href="/destinations/' + slug + '/">' + escapeHtmlText(DESTINATION_PAGES[slug].h1) + '</a></li>')
    .join('')
    + ALL_SERVICE_SLUGS.map((slug) => '<li><a href="' + escapeHtmlAttr(SERVICE_SEO_CATALOG[slug].path + '/') + '">فئة ' + escapeHtmlText(SERVICE_SEO_CATALOG[slug].nameAr) + '</a></li>').join('')
    + '<li><a href="/about/">عن الوكيل</a></li>';
  return injectStaticSeoContent(
    html,
    '<h1>' + escapeHtmlText(DESTINATIONS_HUB.h1) + '</h1><p>' + escapeHtmlText(DESTINATIONS_HUB.intro) + '</p><nav aria-label="صفحات الوجهات"><ul>' + links + '</ul></nav>'
  );
}

function injectDestinationSeoHtml(baseHtml: string, slug: DestinationPageSlug, siteOrigin: string): string {
  const entry = DESTINATION_PAGES[slug];
  const pageUrl = `${siteOrigin}/destinations/${slug}/`;
  const ogImageUrl = `${siteOrigin}${entry.ogImagePath}`;

  let html = baseHtml;
  html = replaceTagAttr(html, /<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(entry.title)}</title>`);
  html = replaceTagAttr(html, /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escapeHtmlAttr(entry.description)}" />`);
  html = replaceTagAttr(html, /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${escapeHtmlAttr(pageUrl)}" />`);
  html = replaceTagAttr(html, /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escapeHtmlAttr(entry.ogTitle)}" />`);
  html = replaceTagAttr(html, /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escapeHtmlAttr(entry.ogDescription)}" />`);
  html = replaceTagAttr(html, /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${escapeHtmlAttr(pageUrl)}" />`);
  html = replaceTagAttr(html, /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${escapeHtmlAttr(ogImageUrl)}" />`);
  html = replaceTagAttr(html, /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image:alt" content="${escapeHtmlAttr(entry.ogImageAltAr)}" />`);
  html = replaceTagAttr(html, /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${escapeHtmlAttr(entry.ogTitle)}" />`);
  html = replaceTagAttr(html, /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${escapeHtmlAttr(entry.ogDescription)}" />`);
  html = replaceTagAttr(html, /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:image" content="${escapeHtmlAttr(ogImageUrl)}" />`);

  const schema = buildDestinationSchemaGraph(slug, siteOrigin);
  const schemaTag = `<script id="al-wakeel-schema-ld" type="application/ld+json">${JSON.stringify(schema)}</script>`;
  if (/<script[^>]*id="al-wakeel-schema-ld"[^>]*>[\s\S]*?<\/script>/i.test(html)) {
    html = html.replace(/<script[^>]*id="al-wakeel-schema-ld"[^>]*>[\s\S]*?<\/script>/i, schemaTag);
  } else {
    throw new Error('Destination SEO prerender could not find the shared JSON-LD script in index.html');
  }
  return injectStaticSeoContent(html, buildDestinationStaticSeoContent(slug));
}

// index.html carries static metadata for the no-JS shell and for local dev, and
// the build below rewrites it from src/data/seoCatalog.ts. The two drifted before
// (the committed title did not match HOME_SEO), so fail the build on any mismatch
// instead of shipping two versions of the same page.
function assertSourceMetadataMatchesCatalog(sourceHtml: string, siteOrigin: string): void {
  const read = (pattern: RegExp, label: string): string => {
    const match = sourceHtml.match(pattern);
    if (!match) throw new Error('index.html is missing ' + label);
    return match[1];
  };
  const expectations: Array<[string, string, string]> = [
    ['<title>', read(/<title>([\s\S]*?)<\/title>/i, 'a <title>'), HOME_SEO.title],
    ['meta description', read(/<meta\s+name="description"\s+content="([^"]*)"/i, 'a meta description'), HOME_SEO.metaDescription],
    ['canonical', read(/<link\s+rel="canonical"\s+href="([^"]*)"/i, 'a canonical link'), siteOrigin + '/'],
    ['og:title', read(/<meta\s+property="og:title"\s+content="([^"]*)"/i, 'an og:title'), HOME_SEO.ogTitle],
    ['og:description', read(/<meta\s+property="og:description"\s+content="([^"]*)"/i, 'an og:description'), HOME_SEO.ogDescription],
    ['og:url', read(/<meta\s+property="og:url"\s+content="([^"]*)"/i, 'an og:url'), siteOrigin + '/'],
  ];
  for (const [label, actual, expected] of expectations) {
    if (actual !== expected) {
      throw new Error(
        'index.html ' + label + ' does not match src/data/seoCatalog.ts. Committed: "' + actual + '". Catalog: "' + expected + '". Update index.html or the catalog so the shell and the build agree.'
      );
    }
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const siteOrigin = resolveSiteOrigin(env.VITE_SITE_URL);
  assertSourceMetadataMatchesCatalog(fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8'), siteOrigin);

  return {
    build: {
      rollupOptions: {
        output: {
          // Keep booking domain rules out of the large modal UI chunk.
          // These modules form one dependency cluster and are loaded only with booking flows.
          manualChunks(id) {
            if (
              id.includes('/src/lib/bookingEngine.') ||
              id.includes('/src/lib/bookingDecision.') ||
              id.includes('/src/lib/whatsappBooking.') ||
              id.includes('/src/lib/bookingRecord.') ||
              id.includes('/src/data/verifiedFleet.')
            ) {
              return 'booking-domain';
            }
          },
        },
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        // 'prompt' on purpose: 'autoUpdate' makes the plugin inject
        // skipWaiting() + clientsClaim() into the worker, which lets a new build
        // take over the page that is already open. This app registers the worker
        // itself and applies updates at a moment nobody is reading.
        registerType: 'prompt',
        injectRegister: null,
        // A new path is the only way out for a device whose old worker still
        // controls navigation: the browser never asks the old worker about a
        // URL it never saw, it fetches this file from the network.
        filename: PWA_WORKER_FILE,
        includeAssets: ['brand-emblem.webp', 'brand-mark.svg', 'brand-app-icon.svg', 'icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png', 'robots.txt'],
        manifest: {
          id: '/',
          name: 'Al Wakeel Limousine | الوكيل لخدمات الليموزين',
          short_name: 'الوكيل',
          description: 'خدمات ليموزين ونقل فاخر في مصر – تنقل خاص من وإلى المطارات والوجهات السياحية.',
          theme_color: '#101010',
          background_color: '#101010',
          display: 'standalone',
          orientation: 'portrait',
          dir: 'rtl',
          lang: 'ar-EG',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/brand-app-icon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any',
            },
            {
              src: '/brand-app-icon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          importScripts: [PWA_MESSAGING_WORKER_PATH, PWA_CLEANUP_SCRIPT_PATH],
          cacheId: PWA_CACHE_ID,
          // A new build installs and then waits. It must not take the page over
          // on its own: skipping the wait (and claiming the open page) is what
          // reloaded a reader back to the top of the home page mid-scroll, and
          // it also threw away the cached chunks that page was still using.
          // The page asks the waiting worker to step aside at a quiet moment
          // (src/lib/appUpdate.ts, message handled in public/sw-cleanup.js).
          skipWaiting: false,
          clientsClaim: false,
          cleanupOutdatedCaches: true,
          navigateFallback: null,
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,ico,svg,woff,woff2}'],
          // Admin-only screens are never opened offline, and precaching them
          // made every installation download them up front. They stay lazy
          // chunks fetched on demand, so a customer installs a smaller app.
          globIgnores: [
            '**/AdminDashboard-*.js',
            '**/AdminAnalyticsPanel-*.js',
            '**/CustomerBookings-*.js',
          ],
          runtimeCaching: [
            {
              // Large fleet/gallery images are cached after first use, not downloaded on PWA installation.
              urlPattern: ({ request }) => request.destination === 'image',
              handler: 'CacheFirst',
              options: {
                cacheName: 'al-wakeel-images-v1',
                expiration: {
                  maxEntries: 80,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              // Always fetch the document shell from the current deployment.
              // Replaying an older cached index.html after a deploy can reference
              // deleted Vite chunks, leaving the prerendered SEO fallback on screen
              // and breaking the /book route. Static assets remain precached/cached
              // independently; offline navigation is intentionally not promised here.
              urlPattern: ({ request }) => request.mode === 'navigate',
              handler: 'NetworkOnly',
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
      // Dev + Static Prerender SEO plugin so direct URLs (/services/:slug)
      // serve exact category-specific <title>, OG tags, canonical URL, and JSON-LD
      // even for crawlers that do not execute JavaScript (WhatsApp / Facebook / Twitter / Google).
      {
        name: 'al-wakeel-static-route-seo',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const rawUrl = (req.url || '/').split('?')[0];
            if (req.method === 'GET' && rawUrl === '/sw.js') {
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
              res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
              res.end(
                "self.addEventListener('install',function(){self.skipWaiting();});" +
                "self.addEventListener('activate',function(e){e.waitUntil(" +
                "self.clients.claim()" +
                ".then(function(){return caches.keys();})" +
                ".then(function(ks){return Promise.all(ks.map(function(k){return caches.delete(k);}));})" +
                ".then(function(){return self.clients.matchAll({includeUncontrolled:true,type:'window'});})" +
                ".then(function(cs){return self.registration.unregister().then(function(){cs.forEach(function(c){try{c.navigate(c.url);}catch(_){}});});})" +
                ");});"
              );
              return;
            }
            if (req.method === 'GET' && req.headers.accept && req.headers.accept.includes('text/html')) {
              const originalWriteHead = res.writeHead.bind(res);
              res.writeHead = ((statusCode: number, ...args: unknown[]) => {
                res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
                res.setHeader('Pragma', 'no-cache');
                res.setHeader('Expires', '0');
                return (originalWriteHead as (...a: unknown[]) => typeof res)(statusCode, ...args);
              }) as typeof res.writeHead;
            }
            next();
          });
          server.middlewares.use(async (req, res, next) => {
            const rawUrl = req.url || '/';
            const [pathnameOnly, queryOnly] = rawUrl.split('?');
            if (
              req.method !== 'GET' ||
              (pathnameOnly !== '/book' &&
                pathnameOnly !== INSTALL_SHARE_PATH &&
                pathnameOnly !== INSTALL_SHARE_PATH + '/' &&
                (!pathnameOnly.startsWith('/services/') || pathnameOnly.includes('.')))
            ) {
              next();
              return;
            }

            if (pathnameOnly === INSTALL_SHARE_PATH || pathnameOnly === INSTALL_SHARE_PATH + '/') {
              try {
                const templatePath = path.resolve(import.meta.dirname, 'index.html');
                const rawHtml = fs.readFileSync(templatePath, 'utf-8');
                const transformed = await server.transformIndexHtml(rawUrl, rawHtml);
                const reqOrigin = req.headers.host
                  ? `http://${req.headers.host}`
                  : siteOrigin;
                res.statusCode = 200;
                res.setHeader('Content-Type', 'text/html; charset=utf-8');
                res.end(injectInstallShareSeoHtml(transformed, reqOrigin));
              } catch (err) {
                next(err as Error);
              }
              return;
            }

            const slug = pathnameOnly === '/book'
              ? null
              : parseServiceSlugFromLocation(pathnameOnly, queryOnly ? `?${queryOnly}` : '');
            if (pathnameOnly !== '/book' && !slug) {
              next();
              return;
            }

            try {
              const templatePath = path.resolve(import.meta.dirname, 'index.html');
              const rawHtml = fs.readFileSync(templatePath, 'utf-8');
              const transformed = await server.transformIndexHtml(rawUrl, rawHtml);
              const reqOrigin = req.headers.host
                ? `http://${req.headers.host}`
                : siteOrigin;
              const finalHtml = pathnameOnly === '/book'
                ? injectBookingSeoHtml(transformed, reqOrigin)
                : injectServiceCategorySeoHtml(transformed, slug!, reqOrigin);
              res.statusCode = 200;
              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.end(finalHtml);
            } catch (err) {
              next(err as Error);
            }
          });
        },
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const baseIndexPath = path.resolve(distDir, 'index.html');
          if (!fs.existsSync(baseIndexPath)) {
            return;
          }
          const baseHtml = fs.readFileSync(baseIndexPath, 'utf-8');
          const homeHtml = injectHomeSeoHtml(baseHtml, siteOrigin);
          fs.writeFileSync(
            baseIndexPath,
            injectStaticSeoContent(homeHtml, buildHomeStaticSeoContent()),
            'utf-8'
          );

          const bookingRouteDir = path.resolve(distDir, 'book');
          fs.mkdirSync(bookingRouteDir, { recursive: true });
          fs.writeFileSync(
            path.resolve(bookingRouteDir, 'index.html'),
            injectBookingSeoHtml(baseHtml, siteOrigin),
            'utf-8'
          );

          for (const slug of ALL_SERVICE_SLUGS) {
            const routeDir = path.resolve(distDir, 'services', slug);
            fs.mkdirSync(routeDir, { recursive: true });
            const prerenderedHtml = injectServiceCategorySeoHtml(
              baseHtml,
              slug,
              siteOrigin
            );
            fs.writeFileSync(
              path.resolve(routeDir, 'index.html'),
              prerenderedHtml,
              'utf-8'
            );
          }

          // Pre-render unique SEO head/schema for every company and policy route.
          // This ensures crawlers and social unfurlers receive page-specific metadata
          // before React hydrates, rather than the homepage shell metadata.
          for (const slug of Object.keys(COMPANY_SEO)) {
            const routeDir = path.resolve(distDir, slug);
            fs.mkdirSync(routeDir, { recursive: true });
            fs.writeFileSync(
              path.resolve(routeDir, 'index.html'),
              injectCompanySeoHtml(baseHtml, slug, siteOrigin),
              'utf-8'
            );
          }

          // Destinations hub: one index document for every destination page.
          {
            const hubDir = path.resolve(distDir, 'destinations');
            fs.mkdirSync(hubDir, { recursive: true });
            fs.writeFileSync(
              path.resolve(hubDir, 'index.html'),
              injectDestinationsHubSeoHtml(baseHtml, siteOrigin),
              'utf-8'
            );
          }

          // Destination landing pages: one prerendered document per route, with
          // its own canonical, share metadata and Service/Breadcrumb schema.
          for (const destinationSlug of DESTINATION_PAGE_SLUGS) {
            const routeDir = path.resolve(distDir, 'destinations', destinationSlug);
            fs.mkdirSync(routeDir, { recursive: true });
            fs.writeFileSync(
              path.resolve(routeDir, 'index.html'),
              injectDestinationSeoHtml(baseHtml, destinationSlug, siteOrigin),
              'utf-8'
            );
          }

          // Menu entries that are pages of their own: one prerendered document
          // each, so a direct link answers with its own title and canonical.
          for (const sectionPage of SECTION_PAGES) {
            const routeDir = path.resolve(distDir, sectionPage.path.replace(/^\//, ''));
            fs.mkdirSync(routeDir, { recursive: true });
            fs.writeFileSync(
              path.resolve(routeDir, 'index.html'),
              injectSectionPageSeoHtml(baseHtml, sectionPage, siteOrigin),
              'utf-8'
            );
          }

          // Private account and administration routes must be noindex in the
          // initial HTML response, before any client-side JavaScript executes.
          for (const slug of ['admin', 'profile', 'my-bookings']) {
            const routeDir = path.resolve(distDir, slug);
            fs.mkdirSync(routeDir, { recursive: true });
            fs.writeFileSync(
              path.resolve(routeDir, 'index.html'),
              injectPrivateRouteRobotsHtml(baseHtml, slug, siteOrigin),
              'utf-8'
            );
          }

          // The install share link: its own document, so a link posted to
          // WhatsApp or Facebook previews the install card instead of the
          // homepage. The page renders the same install screen as ?install=1.
          {
            const installDir = path.resolve(distDir, INSTALL_SHARE_PATH.replace(/^\//, ''));
            fs.mkdirSync(installDir, { recursive: true });
            fs.writeFileSync(
              path.resolve(installDir, 'index.html'),
              injectInstallShareSeoHtml(baseHtml, siteOrigin),
              'utf-8'
            );
          }
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

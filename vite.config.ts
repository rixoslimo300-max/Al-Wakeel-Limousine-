import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import {
  ALL_SERVICE_SLUGS,
  HOME_SEO,
  SERVICE_SEO_CATALOG,
  ServiceCategorySlug,
  buildHomeSchemaGraph,
  buildFaqPageNode,
  buildServiceCategorySchemaGraph,
  parseServiceSlugFromLocation,
  resolveSiteOrigin,
} from './src/data/seoCatalog.ts';
import { SERVICE_FAQ_ITEMS } from './src/data/serviceFaqs.ts';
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

function injectStaticSeoContent(baseHtml: string, content: string): string {
  const rootPattern = /<div id="root"><\/div>/i;
  if (!rootPattern.test(baseHtml)) {
    throw new Error('SEO prerender could not find the #root mount point in index.html');
  }

  // React owns #root and createRoot() must never receive prerendered SEO markup
  // as if it were application state. Keep the no-JS fallback outside that root
  // so it cannot flash over, conflict with, or be mistaken for the live booking UI.
  return baseHtml.replace(
    rootPattern,
    '<div id="root"></div><noscript><div class="aw-static-seo-content">' + content + '</div></noscript>'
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
    'الموقع مخصص لإرسال طلب الحجز ومراجعته، ولا يجمع مدفوعات إلكترونية مقدمة حاليًا. يبدأ التأكيد بعد مراجعة الشركة للطلب والاتفاق على تفاصيل التنفيذ.'
  ].map((p) => '<p>' + escapeHtmlText(p) + '</p>').join('');
  const destinationLinks = DESTINATION_PAGE_SLUGS.map((slug) => {
    const entry = DESTINATION_PAGES[slug];
    return '<li><a href="/destinations/' + escapeHtmlAttr(slug) + '/">' + escapeHtmlText(entry.h1) + '</a><p>' + escapeHtmlText(entry.description) + '</p></li>';
  }).join('');
  const destinations = '<section><h2>دليل الوجهات والمسارات</h2><ul>' + destinationLinks + '</ul></section>';
  return '<main class="aw-static-seo-content" lang="ar" dir="rtl"><h1>' + escapeHtmlText(HOME_SEO.title) + '</h1><p>' + escapeHtmlText(HOME_SEO.metaDescription) + '</p>' + context + destinations + '<h2>فئات خدمة الليموزين</h2>' + services + '<p>للاطلاع على تفاصيل الشركة والخدمات، يمكنك زيارة <a href="/about/">من نحن</a> أو <a href="/company-policy/">سياسة الشركة وشروط الخدمة</a>.</p></main>';
}

function buildServiceStaticSeoContent(slug: ServiceCategorySlug): string {
  const entry = SERVICE_SEO_CATALOG[slug];
  const paragraphs = entry.staticContent.paragraphs
    .map((paragraph) => '<p>' + escapeHtmlText(paragraph) + '</p>')
    .join('');
  const faqs = entry.staticContent.faqs.map((faq) =>
    '<section><h2>' + escapeHtmlText(faq.question) + '</h2><p>' + escapeHtmlText(faq.answer) + '</p></section>'
  ).join('');
  const related = ALL_SERVICE_SLUGS.filter((item) => item !== slug).map((item) => {
    const sibling = SERVICE_SEO_CATALOG[item];
    return '<li><a href="' + escapeHtmlAttr(sibling.path + '/') + '">' + escapeHtmlText(sibling.nameAr) + '</a></li>';
  }).join('');
  const decisionLinks = '<li><a href="/destinations/">الوجهات والأسعار المعتمدة</a></li><li><a href="/destinations/alexandria-borg-el-arab-airport/">ليموزين مطار برج العرب</a></li><li><a href="/destinations/alexandria-cairo-airport/">توصيل واستقبال مطار القاهرة</a></li><li><a href="/destinations/alexandria-sphinx-airport/">سيارة خاصة إلى مطار سفنكس</a></li><li><a href="/destinations/alexandria-alamein-airport/">ليموزين مطار العلمين DBB</a></li><li><a href="/destinations/alexandria-cairo-city/">سيارة خاصة من الإسكندرية إلى القاهرة</a></li><li><a href="/about/">عن الوكيل لخدمات الليموزين</a></li><li><a href="/passengers-luggage/">الركاب والأمتعة</a></li>';
  return '<main class="aw-static-seo-content" lang="ar" dir="rtl"><h1>' + escapeHtmlText(entry.seoTitle) + '</h1><p>' + escapeHtmlText(entry.metaDescription) + '</p>' + paragraphs + '<h2>أسئلة شائعة عن ' + escapeHtmlText(entry.nameAr) + '</h2>' + faqs + '<p><a href="/book/">ابدأ طلب الحجز</a> أو ارجع إلى <a href="/">الصفحة الرئيسية</a>.</p><h2>صفحات تساعدك على القرار</h2><ul>' + decisionLinks + '</ul><h2>فئات أخرى</h2><ul>' + related + '</ul></main>';
}

function buildCompanyStaticSeoContent(slug: string, entry: CompanySeoEntry): string {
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

type CompanySeoEntry = { title: string; description: string };
const COMPANY_SEO: Record<string, CompanySeoEntry> = {
  about: { title: 'من نحن | الوكيل لخدمات الليموزين', description: 'تعرف على الوكيل لخدمات الليموزين والنقل الخاص من الإسكندرية إلى المطارات والوجهات الرئيسية داخل مصر، وطريقة تنظيم الرحلات وتأكيدها.' },
  'el-alamein-airport': { title: 'ليموزين مطار العلمين الدولي (الضبعة) DBB من وإلى الإسكندرية | الوكيل', description: 'انتقال خاص من وإلى مطار العلمين الدولي DBB في الضبعة. ميّز بين المطار ومدينة العلمين والمنتجعات، وحدد عنوانك ورقم الرحلة والحمولة لمراجعة السعر.' },
  vision: { title: 'رؤيتنا ورسالتنا | الوكيل لخدمات الليموزين', description: 'رؤية الوكيل لخدمات الليموزين ورسالتنا في تنظيم الانتقالات الخاصة، ووضوح تفاصيل الخدمة والتكلفة والعناية بتجربة العميل.' },
  'privacy-policy': { title: 'سياسة الخصوصية | الوكيل لخدمات الليموزين', description: 'اطلع على كيفية جمع واستخدام وحماية بيانات العملاء عند زيارة موقع الوكيل لخدمات الليموزين أو طلب خدمة أو استخدام حساب العميل.' },
  'company-policy': { title: 'سياسة الشركة وشروط الخدمة | الوكيل', description: 'الإطار المنظم لطلبات الحجز والتأكيد والأسعار وفئات السيارات والركاب والأمتعة والتعديل والإلغاء والدفع والتواصل.' },
  'booking-confirmation': { title: 'طلب الحجز وتأكيده | الوكيل ليموزين', description: 'تعرف على مراحل طلب خدمة الليموزين، والبيانات التي نراجعها، ومتى يصبح الحجز مؤكدًا بعد قبول الشركة والاتفاق على التفاصيل.' },
  'pricing-quotes': { title: 'الأسعار وعروض الأسعار | الوكيل ليموزين', description: 'توضيح الأسعار المعتمدة على الموقع، وطلبات عروض الأسعار للمسارات والخدمات التي تحتاج إلى مراجعة خاصة قبل التأكيد.' },
  'service-category': { title: 'فئات خدمة الليموزين والسيارات | الوكيل', description: 'كيف تختار فئة الانتقال المناسبة، وكيف تحدد الشركة السيارة المتاحة وفق السعة والتوافر ومتطلبات الرحلة.' },
  'passengers-luggage': { title: 'الركاب والحقائب وسعة السيارة | الوكيل', description: 'إرشادات تسجيل عدد الركاب والحقائب وتقييم السعة الفعلية لاختيار فئة الليموزين المناسبة للرحلة.' },
  'schedule-pickup': { title: 'مواعيد الرحلات ونقاط الالتقاء | الوكيل', description: 'إرشادات تحديد موعد التحرك والعنوان ونقطة الالتقاء وبيانات الرحلات الجوية وتحديث أي تغيير قبل التنفيذ.' },
  'changes-cancellation': { title: 'تعديل أو إلغاء حجز الليموزين | الوكيل', description: 'كيفية طلب تعديل أو إلغاء حجز الليموزين، ومراجعة التوافر وأي شروط أو رسوم يتم الاتفاق عليها مسبقًا.' },
  'waiting-emergencies': { title: 'الانتظار وتأخر الرحلات والظروف الطارئة | الوكيل', description: 'تعرف على تنظيم الانتظار والتعامل مع تأخر الرحلات والازدحام والظروف الطارئة وفق تفاصيل الاتفاق عند تأكيد الحجز.' },
  payment: { title: 'سياسة الدفع | الوكيل لخدمات الليموزين', description: 'معلومات عن الاتفاق على وسيلة السداد وتوقيته، وتوضيح أن الموقع لا يجمع مدفوعات إلكترونية مقدمة حاليًا.' },
  'customer-responsibilities': { title: 'مسؤوليات العميل | الوكيل ليموزين', description: 'المعلومات والاستعدادات المطلوبة من العميل للمساعدة في تنفيذ رحلة الليموزين وفق الموعد والتفاصيل المتفق عليها.' },
  'communication-complaints': { title: 'التواصل والاستفسارات والشكاوى | الوكيل', description: 'قنوات التواصل مع الوكيل لخدمات الليموزين للاستفسارات والحجوزات والتعديلات وإرسال الملاحظات والشكاوى.' },
  'terms-updates': { title: 'تحديث الشروط والأحكام | الوكيل ليموزين', description: 'كيفية مراجعة النسخة المنشورة من سياسة الشركة وشروط الخدمة، ومراعاة الاتفاقات الخاصة المؤكدة كتابةً.' },
};

/** The menu entries that are pages of their own, not home-page sections. */
const SECTION_PAGES: Array<{
  path: string;
  title: string;
  description: string;
  staticSections: Array<{ heading: string; body: string }>;
}> = [
  {
    path: '/airport-transfers',
    title: 'ليموزين مطارات من الإسكندرية | توصيل واستقبال خاص – الوكيل',
    description: 'احجز ليموزين من الإسكندرية إلى مطار برج العرب (مطار الإسكندرية الدولي) أو القاهرة أو سفنكس أو العلمين DBB، واطلب استقبالًا من المطار إلى عنوانك. حدّد الاتجاه والحمولة لمراجعة السعر أو عرض السعر.',
    staticSections: [
      { heading: 'ابدأ باسم المطار الصحيح', body: 'مطار الإسكندرية الدولي هو مطار برج العرب سابقًا، بينما مطار القاهرة وسفنكس والعلمين وجهات مستقلة. مطار العلمين الدولي يُعرف أيضًا بمطار الضبعة ورمزه DBB. طابق اسم المطار ورمزه مع التذكرة قبل إرسال الطلب حتى لا يُبنى الحجز على وجهة مختلفة.' },
      { heading: 'السعر يتبع المسار والفئة', body: 'يعرض الموقع السعر المعتمد عندما يكون المسار والفئة مدرجين. إذا لم تظهر قيمة، يمكنك إرسال تفاصيل الرحلة لطلب عرض سعر قبل التأكيد. لا تنقل سعر مطار إلى مطار آخر أو إلى عنوان داخل المدينة.' },
      { heading: 'بيانات تجعل ترتيب الرحلة أدق', body: 'حدد عنوان الاستلام أو النزول، والاتجاه، والتاريخ والوقت، وعدد الركاب والحقائب. عند الاستقبال أضف شركة الطيران ورقم الرحلة ومبنى الركاب أو اسم المطار كما في التذكرة. راجع الفئة وفق الحمولة قبل إرسال الطلب.' },
      { heading: 'من الطلب إلى التأكيد', body: 'تراجع الشركة المسار والتوافر والسعر والتفاصيل الخاصة، ثم تتواصل معك لاعتماد التنفيذ. إرسال الطلب لا يثبت السيارة أو الموعد تلقائيًا؛ يصبح الحجز مؤكدًا بعد قبول الشركة والاتفاق على التفاصيل.' },
      { heading: "الفرق بين المطارات الأربعة ليس تفصيلًا شكليًا", body: "مطار برج العرب هو المطار الذي تستخدم وزارة الطيران له اسم مطار الإسكندرية الدولي، أما مطار القاهرة ومطار سفنكس ومطار العلمين الدولي DBB فهي وجهات مستقلة. لا تختَر المطار بناءً على اسم المدينة وحده؛ طابق الاسم والرمز في التذكرة. هذا مهم خصوصًا عند حجز الاستقبال، لأن نقطة الوصول الصحيحة تحدد الطريق والعنوان الذي سيُبنى عليه عرض السعر." },
      { heading: "رحلة المغادرة: وقت التحرك يختلف عن وقت الإقلاع", body: "عند طلب سيارة من الإسكندرية إلى المطار، أدخل عنوان الاستلام ووقت التحرك الذي تريده، لا وقت إقلاع الطائرة فقط. ضع في حسابك الطريق وإجراءات تسجيل السفر والحقائب ومتطلبات شركة الطيران. لا يمكن اعتماد زمن ثابت لكل العناوين؛ نقطة الانطلاق وحالة الطريق وموعد السفر عوامل تؤثر في التخطيط." },
      { heading: "رحلة الوصول: بيانات الطائرة لا تكفي وحدها", body: "في استقبال المطار، أرسل اسم المطار كما في التذكرة، وشركة الطيران ورقم الرحلة وموعد الوصول ومبنى الركاب إن كان معلومًا. ثم اكتب عنوان النزول النهائي بالتفصيل: حي أو فندق أو قرية وبوابة. إذا كانت الوجهة داخل القاهرة أو الجيزة، فحدد الحي والعنوان بدل الاكتفاء باسم المحافظة." },
      { heading: "كيف تختار الفئة وتراجع السعر؟", body: "قارن عدد الركاب والحقائب مع حدود الفئة؛ فالسيدان حتى ثلاثة ركاب وثلاث حقائب، وبريميوم لها تركيبات سعة مختلفة، والميني فان والفان لهما حدود مستقلة. يظهر السعر المعتمد عندما يكون المسار والفئة مدرجين، أما غير ذلك فيحتاج إلى عرض سعر. كل اتجاه يُراجع على حدة، وإرسال الطلب لا يعني تأكيده تلقائيًا." },
    ],
  },
  {
    path: '/services',
    title: 'فئات سيارات ليموزين الإسكندرية | سيدان وبريميوم وفان – الوكيل',
    description: 'قارن سيدان وبريميوم وميني فان وميني فان فخمة وفان لرحلات المطارات والانتقالات الخاصة من الإسكندرية. اختر الفئة حسب تركيبة الركاب والحقائب، وراجع السعر المعتمد أو اطلب عرض سعر.',
    staticSections: [
      { heading: 'لا تختَر السيارة من الصورة وحدها', body: 'الاختيار في الموقع يكون لفئة الخدمة، لا لموديل سيارة بعينه. حدد عدد الركاب والحقائب أولًا، ثم اختر الفئة التي تتوافق مع الحمولة. السيارة الفعلية تحدد وفق التوافر ومتطلبات الرحلة، وأي تخصيص خاص يحتاج إلى اتفاق صريح.' },
      { heading: 'كل فئة لها استخدام وسعة مختلفة', body: 'السيدان للرحلات الصغيرة حتى 3 ركاب و3 حقائب. بريميوم توفر تركيبات سعة أوسع وفق عدد الركاب والحقائب. ميني فان وميني فان فخمة فئتان منفصلتان، بينما فان مخصصة للمجموعات حتى 10 ركاب و10 حقائب. راجع صفحة الفئة لمعرفة حدودها الدقيقة.' },
      { heading: 'السعر لا يُفترض من فئة أخرى', body: 'يظهر السعر عندما يكون المسار والفئة مدرجين ضمن الأسعار المعتمدة. المسارات أو الفئات غير المسعّرة تحتاج إلى مراجعة وعرض سعر. لا تعتبر سعر السيدان سعرًا لبريميوم أو للميني فان.' },
      { heading: 'اختيار واعٍ قبل إرسال الطلب', body: 'أدخل الوجهة والموعد والعدد الحقيقي للركاب والحقائب، ثم راجع الفئة والسعر الظاهر. بعد الإرسال تراجع الشركة التوافر والتفاصيل، ويُعتمد الحجز بعد قبول الطلب والاتفاق على التنفيذ.' },
      { heading: "السيدان وبريميوم: أين يقع الفرق؟", body: "السيدان مناسبة حتى ثلاثة ركاب وثلاث حقائب. أما بريميوم فتقبل تركيبات محددة: ثلاثة ركاب وأربع حقائب، أو أربعة ركاب وواحدة إلى ثلاث حقائب، أو خمسة ركاب وحقيبة واحدة. لذلك أربعة ركاب وأربع حقائب لا تدخل في الحد المنشور لبريميوم؛ راجع فئة أخرى بدل افتراض أن المقاعد وحدها تكفي." },
      { heading: "ميني فان وميني فان فخمة: السعة متقاربة وطبيعة الخدمة مختلفة", body: "كلتا الفئتين لهما حدود سعة أساسية متقاربة: ثلاثة ركاب أو أقل مع خمس حقائب، أو خمسة ركاب مع حقيبة واحدة كحد أقصى. الاختلاف في طبيعة الفئة ومستوى الضيافة، وليس في السماح بحمولة مفتوحة. اختر الميني فان للمساحة العملية، وراجع الميني فان الفخمة عندما تكون طبيعة الاستقبال وتجهيز المقصورة جزءًا من متطلباتك." },
      { heading: "فان للمجموعات الأكبر", body: "فئة Van مستقلة للمجموعات حتى عشرة ركاب وعشر حقائب. إذا تجاوز عدد المجموعة أو الأمتعة الحد المعلن، فلا تفترض قبول الطلب تلقائيًا؛ اذكر الأعداد والأحجام واطلب مراجعة ترتيب مناسب. كما أن الحقائب كبيرة الحجم أو معدات العمل قد تحتاج إلى توضيح حتى لو كان عدد القطع ضمن الحد." },
      { heading: "كيف تقرأ السعر قبل اختيار الفئة؟", body: "السعر المعروض مرتبط بالمسار والفئة والاتجاه المحددين، ولا ينتقل تلقائيًا من السيدان إلى بريميوم أو الميني فان أو الفان. تظهر الأسعار المعتمدة للمسارات المدرجة، وتحتاج الفئات أو الوجهات غير المسعّرة إلى عرض سعر. الحجز يكون لفئة خدمة، أما موديل السيارة الفعلي فيتحدد وفق التوافر ما لم يتم الاتفاق على غير ذلك صراحة." },
    ],
  },
  {
    path: '/daily-rental',
    title: 'سيارة بسائق باليوم في الإسكندرية | باقات 8 و12 ساعة – الوكيل',
    description: 'احجز سيارة بسائق باليوم داخل الإسكندرية، واختر باقة 8 ساعات حتى 120 كم أو 12 ساعة حتى 150 كم. تعرّف على حدود الوقت والمسافة وما يدخل في الباقة قبل طلب الحجز.',
    staticSections: [
      { heading: 'متى تكون الباقة اليومية أنسب؟', body: 'إذا كان يومك يتضمن عدة اجتماعات أو زيارات أو مشاوير متتابعة داخل الإسكندرية، فقد تكون باقة السيارة بسائق أوضح من ترتيب رحلة منفصلة لكل انتقال. اخترها عندما تحتاج إلى استخدام ممتد خلال اليوم، لا لمجرد انتقال واحد من نقطة إلى أخرى.' },
      { heading: 'اختر الباقة حسب جدولك', body: 'باقة 8 ساعات تسمح بالاستخدام حتى 120 كم داخل الإسكندرية، وباقة 12 ساعة حتى 150 كم. راجع السعر والحدود المعلنة لكل باقة، وخطط ترتيب محطاتك ضمن المدة والمسافة قبل إرسال الطلب.' },
      { heading: 'ما الذي يجب توضيحه قبل الحجز؟', body: 'حدد تاريخ الاستخدام ووقت البداية ونطاق التحركات المتوقع وعدد الركاب وأي متطلبات خاصة. إذا كان جدولك يتضمن وجهة خارج نطاق الإسكندرية أو مسافة تتجاوز حد الباقة، فلا تفترض دخولها تلقائيًا؛ تواصل لمراجعة إمكانية الترتيب والتكلفة.' },
      { heading: 'اعرف حدود الاتفاق قبل بدء اليوم', body: 'السعر والمدة والمسافة هي حدود الباقة المنشورة. أي وقت أو مسافة إضافية أو تغيير في نطاق الاستخدام يحتاج إلى توضيح واتفاق مسبق قبل التنفيذ. أرسل الطلب بعد اختيار الباقة الأقرب لجدولك ومراجعة تفاصيلها.' },
      { heading: "التأجير اليومي ليس رحلة مطار ذهابًا أو عودة", body: "باقة السيارة بسائق تناسب يومًا يحتوي على أكثر من انتقال أو مواعيد متتابعة داخل الإسكندرية، بينما رحلة المطار لها نقطة انطلاق ووجهة واتجاه وسعر مستقل. إذا كان احتياجك مجرد توصيل إلى مطار برج العرب أو القاهرة، فراجع صفحة الوجهة بدل اختيار باقة يومية لا تحتاج مدتها." },
      { heading: "احسب الوقت والمسافة معًا", body: "باقة 8 ساعات لها حد يصل إلى 120 كم، وباقة 12 ساعة لها حد يصل إلى 150 كم. لا يكفي أن يكون جدولك أقل من عدد الساعات إذا كانت المسافة المتوقعة تتجاوز سقف الكيلومترات، والعكس صحيح. خطط اليوم وفق الحدين معًا، واطلب مراجعة مسبقة إذا توقعت تجاوز أحدهما." },
      { heading: "رتب محطات اليوم قبل إرسال الطلب", body: "اكتب تاريخ الاستخدام ووقت البداية والعناوين أو المناطق التي تتوقع زيارتها، ثم وضح إن كانت هناك محطات متعددة أو تغييرات محتملة في الجدول. لا تفترض أن كل توقف أو امتداد خارج نطاق الإسكندرية يدخل تلقائيًا في السعر الأساسي؛ تتم مراجعة تفاصيل الاستخدام وأي طلب خارج حدود الباقة قبل الاتفاق." },
      { heading: "متى تحتاج إلى عرض مختلف؟", body: "إذا كانت وجهتك خارج نطاق الإسكندرية، أو كان يومك يتجاوز المدة أو المسافة المعلنة، أو تحتاج إلى ترتيب خاص، أرسل تفاصيل الجدول للمكتب قبل اعتماد الحجز. لا تستخدم سعر الباقة اليومية لتقدير رحلة بين المحافظات، ولا تعتبر سعر رحلة المطار بديلًا عن سعر سيارة بسائق لعدة ساعات." },
    ],
  },
  {
    path: '/contact',
    title: 'مكتب حجز ليموزين الإسكندرية | تواصل مع الوكيل',
    description: 'تواصل مع مكتب حجز ليموزين الإسكندرية لترتيب سيارة خاصة إلى المطارات أو استقبال الوصول. أرسل العنوان والموعد والركاب والحقائب لمراجعة الفئة والسعر أو طلب عرض سعر.',
    staticSections: [
      { heading: 'ما المعلومات التي تسرّع الرد؟', body: 'اكتب نقطة التحرك والعنوان النهائي، والتاريخ والوقت، وعدد الركاب والحقائب، واسم المطار ورقم الرحلة عند الاستقبال. وإذا كانت هناك توقفات أو متطلبات خاصة، أضفها من البداية حتى تتم مراجعة الرحلة كاملة.' },
      { heading: 'متى تستخدم نموذج الحجز ومتى تتواصل؟', body: 'استخدم نموذج الحجز لإدخال بيانات الرحلة ومراجعة الفئة والسعر المعتمد. تواصل مع المكتب إذا كان لديك مسار غير مدرج أو عنوان يحتاج إلى توضيح أو طلب خاص يتطلب مراجعة قبل إرسال الطلب.' },
      { heading: 'ماذا يحدث بعد التواصل؟', body: 'يراجع فريق الحجز تفاصيل المسار والتوافر والسعر، ثم يوضح لك ما يمكن اعتماده. لا يُعد إرسال رسالة أو نموذج حجز تأكيدًا تلقائيًا؛ يثبت الحجز بعد قبول الشركة والاتفاق على التفاصيل.' },
      { heading: 'مكتبنا في الإسكندرية', body: 'عنوان المكتب: أبراج قمراية – رشدي – طريق الجيش – الإسكندرية. يمكنك استخدام قنوات الاتصال المنشورة بالموقع للاستفسار أو متابعة طلب قائم.' },
      { heading: "ابدأ برسالة تحتوي على بيانات قابلة للمراجعة", body: "للحصول على رد دقيق، اكتب نقطة التحرك والعنوان النهائي والتاريخ ووقت التحرك وعدد الركاب والحقائب. في استقبال المطار أضف اسم المطار ورقم الرحلة وشركة الطيران وموعد الوصول ومبنى الركاب عند توفره. أما في الساحل، فاسم القرية والبوابة والمرحلة أهم من كتابة «الساحل» فقط." },
      { heading: "متى يكون نموذج الحجز أفضل؟", body: "استخدم نموذج الحجز عندما تكون تفاصيل الرحلة واضحة وتريد اختيار الوجهة والفئة وإدخال الحمولة ومراجعة السعر المعتمد. إذا كان العنوان غير واضح أو المسار غير مدرج أو لديك توقفات أو متطلبات خاصة، تواصل مع مكتب الحجز لطلب مراجعة قبل إرسال الطلب النهائي." },
      { heading: "كيف نفرق بين السعر والاتفاق؟", body: "ظهور سعر معتمد يعني أنه يخص المسار والفئة والاتجاه المحددين في النموذج. وإذا لم تظهر قيمة، فهذا يعني أن الرحلة تحتاج إلى عرض سعر بعد مراجعة التفاصيل. لا يصبح الحجز مؤكدًا بمجرد إرسال رسالة أو نموذج؛ يتم التأكيد بعد قبول الشركة والاتفاق على السعر والموعد وترتيبات التنفيذ." },
      { heading: "تعديل طلب قائم أو الاستفسار عن رحلة سابقة", body: "إذا كنت تتواصل بشأن حجز قائم، أرسل رقم الحجز واسم العميل وتاريخ الرحلة حتى يمكن تحديد الطلب المقصود. وإذا تغير موعد الطيران أو العنوان أو عدد الركاب والحقائب، أبلغ المكتب قبل التنفيذ كلما أمكن؛ قبول التعديل يخضع للتوافر ومراجعة أثر التغيير على السعر." },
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
  // The static H1 lives in the noscript fallback, exactly like every other
  // prerendered route, so React never has to adopt a second heading.
  const sectionFallback = page.staticSections.map((section) =>
    '<section><h2>' + escapeHtmlText(section.heading) + '</h2><p>' + escapeHtmlText(section.body) + '</p></section>'
  ).join('');
  const fallback = '<noscript><div class="aw-static-seo-content" lang="ar" dir="rtl"><h1>'
    + escapeHtmlText(page.title) + '</h1><p>' + escapeHtmlText(page.description) + '</p>'
    + sectionFallback + '<p><a href="/book/">ابدأ طلب الحجز بعد مراجعة تفاصيل رحلتك</a></p></div></noscript>';
  html = /<noscript>[\s\S]*?<\/noscript>/i.test(html)
    ? html.replace(/<noscript>[\s\S]*?<\/noscript>/i, fallback)
    : html.replace('</body>', fallback + '\n</body>');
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
  const sections = entry.sections
    .map((section) => '<section><h2>' + escapeHtmlText(section.heading) + '</h2><p>' + escapeHtmlText(section.body) + '</p></section>')
    .join('');
  const faqs = entry.faqs
    .map((faq) => '<section><h2>' + escapeHtmlText(faq.question) + '</h2><p>' + escapeHtmlText(faq.answer) + '</p></section>')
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
  const approved = approvedFareForRoute(entry.routeId);
  const fareLines = approved
    ? [
        '<li>سيدان مريحة: ' + (approved.sedanPrice !== null ? approved.sedanPrice + ' ج.م' : escapeHtmlText(QUOTE_LINE_AR)) + '</li>',
        '<li>بريميوم: ' + (approved.suvPrice !== null ? approved.suvPrice + ' ج.م' : escapeHtmlText(QUOTE_LINE_AR)) + '</li>',
      ].join('')
    : '<li>' + escapeHtmlText(QUOTE_LINE_AR) + '</li>';
  return (
    '<h1>' + escapeHtmlText(entry.h1) + '</h1>' +
    '<p>' + escapeHtmlText(entry.intro) + '</p>' +
    '<ul>' + fareLines + '</ul>' +
    sections + faqs +
    '<p><a href="/book/">ابدأ طلب الحجز بعد تحديد الوجهة والفئة المناسبة</a></p>' +
    '<section aria-label="مصادر معلومات الوجهة"><h2>مصادر المعلومات</h2><p>المعلومات الجغرافية والتعريفية روجعت بالرجوع إلى المصادر التالية.</p><ul>' + sources + '</ul></section>' +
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
    .join('') + '<li><a href="/el-alamein-airport/">مطار العلمين الدولي (DBB)</a></li>'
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

  const homeSchema = buildHomeSchemaGraph(siteOrigin);
  const homeGraph = Array.isArray(homeSchema['@graph']) ? homeSchema['@graph'] as Array<Record<string, unknown>> : [];
  const approved = approvedFareForRoute(entry.routeId);
  const offers = approved
    ? [
        ...(approved.sedanPrice !== null ? [{ '@type': 'Offer', name: 'سيدان مريحة', price: approved.sedanPrice, priceCurrency: 'EGP', url: pageUrl }] : []),
        ...(approved.suvPrice !== null ? [{ '@type': 'Offer', name: 'بريميوم', price: approved.suvPrice, priceCurrency: 'EGP', url: pageUrl }] : []),
      ]
    : [];
  const faqNode = buildFaqPageNode(pageUrl, entry.faqs);
  // Give airport and destination pages a stable, page-local place entity.
  // Keep airport aliases on one entity to avoid creating duplicate places.
  const airportBySlug: Partial<Record<DestinationPageSlug, Record<string, unknown>>> = {
    'alexandria-borg-el-arab-airport': {
      '@type': 'Airport', '@id': `${pageUrl}#airport`,
      name: 'مطار الإسكندرية الدولي',
      alternateName: ['مطار برج العرب الدولي', 'Borg El Arab Airport'],
      iataCode: 'ALY', icaoCode: 'HEAX',
    },
    'alexandria-cairo-airport': {
      '@type': 'Airport', '@id': `${pageUrl}#airport`,
      name: 'مطار القاهرة الدولي', alternateName: 'Cairo International Airport',
      iataCode: 'CAI',
    },
    'alexandria-sphinx-airport': {
      '@type': 'Airport', '@id': `${pageUrl}#airport`,
      name: 'مطار سفنكس الدولي', alternateName: 'Sphinx International Airport',
      iataCode: 'SPX',
    },
    'alexandria-alamein-airport': {
      '@type': 'Airport', '@id': `${pageUrl}#airport`,
      name: 'مطار العلمين الدولي',
      alternateName: ['مطار الضبعة', 'Al Alamein International Airport', 'El Dabaa Airport'],
      iataCode: 'DBB',
    },
  };
  const placeEntity = airportBySlug[slug] || (slug === 'alexandria-north-coast-marina'
    ? {
        '@type': 'TouristDestination', '@id': `${pageUrl}#destination`,
        name: 'مارينا العلمين', alternateName: 'مارينا الساحل الشمالي',
        description: entry.description, url: pageUrl,
      }
    : null);
  const placeId = placeEntity ? String(placeEntity['@id']) : null;
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      ...homeGraph.filter((node) => node['@type'] !== 'WebPage'),
      ...(placeEntity ? [placeEntity] : []),
      {
        '@type': 'Service',
        '@id': `${pageUrl}#service`,
        name: entry.h1,
        serviceType: 'Private chauffeur transfer',
        description: entry.description,
        url: pageUrl,
        provider: { '@id': `${siteOrigin}/#organization` },
        areaServed: placeId ? { '@id': placeId } : entry.h1,
        ...(offers.length ? { offers } : {}),
      },
      {
        '@type': 'WebPage',
        '@id': `${pageUrl}#webpage`,
        url: pageUrl,
        name: entry.title,
        description: entry.description,
        inLanguage: 'ar-EG',
        isPartOf: { '@id': `${siteOrigin}/#website` },
        about: placeId ? { '@id': placeId } : { '@id': `${siteOrigin}/#organization` },
        mainEntity: { '@id': `${pageUrl}#service` },
        breadcrumb: { '@id': `${pageUrl}#breadcrumb` },
        ...(faqNode ? { hasPart: { '@id': `${pageUrl}#faq` } } : {}),
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${pageUrl}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: `${siteOrigin}/` },
          { '@type': 'ListItem', position: 2, name: 'الوجهات', item: `${siteOrigin}/destinations/` },
          { '@type': 'ListItem', position: 3, name: entry.h1, item: pageUrl },
        ],
      },
      ...(faqNode ? [faqNode] : []),
    ],
  };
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
        registerType: 'autoUpdate',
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
          skipWaiting: true,
          clientsClaim: true,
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
              (pathnameOnly !== '/book' && (!pathnameOnly.startsWith('/services/') || pathnameOnly.includes('.')))
            ) {
              next();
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

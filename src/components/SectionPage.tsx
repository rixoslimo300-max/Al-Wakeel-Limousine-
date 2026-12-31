import React, { useEffect } from 'react';
import { DEFAULT_PUBLIC_SITE_URL, SECTION_PAGE_SEO, TITLE_SUFFIX_AR } from '../data/seoCatalog';

export interface SectionPageProps {
  /** Path this page answers to, e.g. `/services`. */
  path: string;
  /** The one h1 of the page. */
  title: string;
  /** The line under it, used as the meta description too. */
  description: string;
  eyebrow: string;
  children: React.ReactNode;
}

const ORIGIN = DEFAULT_PUBLIC_SITE_URL;

/**
 * A section of the home page as a page of its own.
 *
 * The menu used to scroll the home page to a section. Now each entry has a URL
 * that opens the same content with its own title, description, canonical and
 * schema, so a link can be shared and indexed. The home sections stay where
 * they are and their old anchors keep working.
 */
export const SectionPage: React.FC<SectionPageProps> = ({ path, title, description, eyebrow, children }) => {
  useEffect(() => {
    const pageUrl = `${ORIGIN}${path}/`;
    // The page's own title from the shared map, or the one suffix everywhere else.
    const pageTitle = SECTION_PAGE_SEO[path]?.title ?? `${title}${TITLE_SUFFIX_AR}`;
    const previousTitle = document.title;

    const setMeta = (attribute: 'name' | 'property', key: string, content: string) => {
      let element = document.head.querySelector(`meta[${attribute}="${key}"]`) as HTMLMetaElement | null;
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attribute, key);
        document.head.appendChild(element);
      }
      element.setAttribute('content', content);
    };

    let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    const previousCanonical = canonical?.href || '';
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = pageUrl;

    document.title = pageTitle;
    setMeta('name', 'description', description);
    setMeta('property', 'og:type', 'website');
    setMeta('property', 'og:locale', 'ar_EG');
    setMeta('property', 'og:site_name', 'Al Wakeel Limousine');
    setMeta('property', 'og:title', pageTitle);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:url', pageUrl);
    setMeta('property', 'og:image', `${ORIGIN}/og/al-wakeel-home.jpg`);
    setMeta('property', 'og:image:alt', 'صورة تعريفية لخدمات الوكيل ليموزين والانتقالات الخاصة بسيارة وسائق');
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:title', pageTitle);
    setMeta('name', 'twitter:description', description);
    setMeta('name', 'twitter:image', `${ORIGIN}/og/al-wakeel-home.jpg`);

    const schemaId = 'aw-section-page-schema';
    const previousSchema = document.getElementById(schemaId);
    const schema = document.createElement('script');
    schema.id = schemaId;
    schema.type = 'application/ld+json';
    schema.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: title,
      description,
      url: pageUrl,
      inLanguage: 'ar-EG',
      isPartOf: { '@type': 'WebSite', name: 'الوكيل لخدمات الليموزين', url: `${ORIGIN}/` },
    });
    document.head.appendChild(schema);

    return () => {
      document.title = previousTitle;
      if (previousCanonical) canonical!.href = previousCanonical;
      schema.remove();
      if (previousSchema) document.head.appendChild(previousSchema);
    };
  }, [path, title, description]);

  return (
    <main id="main-content" tabIndex={-1} className="bg-[#171717] text-[#F6F5F1]">
      <div className="mx-auto max-w-5xl px-5 pt-10 sm:px-8">
        <p className="font-latin decorative-en-small tracking-[0.3em] text-[#C9A96B]" dir="ltr">{eyebrow}</p>
        <h1 className="mt-3 font-card-heading text-3xl leading-snug text-white sm:text-4xl">{title}</h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#B7B7B7] sm:text-base">{description}</p>
        <a
          href="/"
          className="mt-5 inline-flex items-center gap-2 rounded-xl border border-[#C9A96B]/35 px-4 py-2 text-xs text-[#DFC89B] hover:bg-[#C9A96B]/10"
        >
          العودة إلى الرئيسية
        </a>
      </div>
      <div className="mt-4">{children}</div>
    </main>
  );
};

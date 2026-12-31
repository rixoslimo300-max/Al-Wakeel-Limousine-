/**
 * One title suffix and one pair of metadata limits for every page.
 *
 * A search result cuts a title at about 60 characters and a description at about
 * 155, so a page title written by hand kept drifting past the cut and the same
 * page could carry two different brand suffixes: the prerendered HTML said one
 * thing and the running app said another. These values are the single source the
 * prerender, the app-side metadata and the build gate all read.
 *
 * COMPANY_BRAND_AR is the interface name approved for the brand
 * (COMPANY_SHORT_NAME_AR in src/lib/companyInfo.ts). The build gate fails when
 * the two disagree, so the name cannot be changed in one place only.
 */

export const COMPANY_BRAND_AR = 'الوكيل لخدمات الليموزين';

/** The one separator between a page title and the brand. */
export const TITLE_SUFFIX_SEPARATOR = ' | ';

/** What every public page title ends with. */
export const TITLE_SUFFIX_AR = TITLE_SUFFIX_SEPARATOR + COMPANY_BRAND_AR;

/** Search results cut longer titles; a title over this is a written-off tail. */
export const SEO_TITLE_MAX_CHARS = 60;

/** Bing's site scan flags a description outside 70-160; keep inside 155. */
export const SEO_DESCRIPTION_MAX_CHARS = 155;

export const SEO_DESCRIPTION_MIN_CHARS = 70;

/**
 * Compose a page title with the one suffix. Page titles are stored without the
 * brand and composed here, so no page can append a second, different suffix.
 */
export function withTitleSuffix(pageTitle) {
  const base = String(pageTitle || '').trim();
  if (!base) return TITLE_SUFFIX_AR.trim();
  if (base.endsWith(TITLE_SUFFIX_AR)) return base;
  return base + TITLE_SUFFIX_AR;
}

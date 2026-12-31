/**
 * The install share link.
 *
 * `/?install=1` still opens the install card, but a query string cannot carry
 * its own share card: WhatsApp, Facebook and LinkedIn read the document the
 * link points at, never the JavaScript that runs inside it. So the install
 * link is published as its own address, `/install/`, which answers with this
 * page's title, description and image. Both addresses open the same screen.
 *
 * The values live here so the build that writes the page and the build gate
 * that checks the published HTML read the same strings.
 */

import { withTitleSuffix } from './seo-limits.mjs';

export const INSTALL_SHARE_PATH = '/install';

export const INSTALL_SHARE_TITLE = 'ثبّت تطبيق الوكيل ليموزين | احجز رحلتك في ضغطة';

/**
 * The document title of /install/. The card title above is what a chat app shows
 * for the shared link; the tab title carries the same brand suffix as every other
 * page, so one page does not answer with two different brands.
 */
export const INSTALL_PAGE_TITLE = withTitleSuffix('ثبّت تطبيق الوكيل ليموزين');

export const INSTALL_SHARE_DESCRIPTION =
  'ثبّت تطبيق الوكيل ليموزين على شاشة هاتفك واحجز رحلتك في ضغطة واحدة من غير ما تفتح المتصفح. ليموزين الإسكندرية والمطارات والرحلات الخاصة.';

export const INSTALL_SHARE_IMAGE_PATH = '/og/al-wakeel-install.jpg';

export const INSTALL_SHARE_IMAGE_ALT = 'كارت تثبيت تطبيق الوكيل ليموزين بخلفية سوداء وذهبية وشعار AW';

export const INSTALL_SHARE_IMAGE_WIDTH = 1200;

export const INSTALL_SHARE_IMAGE_HEIGHT = 630;

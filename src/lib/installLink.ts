/**
 * The install link is the home page with `?install=1`, for example
 * https://al-wakeel-limousine.pages.dev/?install=1
 *
 * Browsers never install a web app from a link alone: the install dialog may
 * only open after the customer taps something on the page. This link therefore
 * opens straight onto a full-screen install card whose single button opens the
 * browser's own install dialog.
 */
export const INSTALL_LINK_PARAM = 'install';

/**
 * The share address for the same screen: `/install/`.
 *
 * A query string cannot carry a share card, because WhatsApp, Facebook and
 * LinkedIn read the document a link points at and never run its JavaScript.
 * `/install/` is therefore published as its own document with this page's
 * metadata, and it opens the same card as `/?install=1`.
 */
export const INSTALL_LINK_PATH = '/install';

export function isInstallLinkRequested(search: string): boolean {
  try {
    return new URLSearchParams(search).get(INSTALL_LINK_PARAM) === '1';
  } catch {
    return false;
  }
}

/** `/install` and `/install/` are the same address to this app. */
export function isInstallPagePath(pathname: string): boolean {
  return pathname.replace(/\/+$/, '') === INSTALL_LINK_PATH;
}

/** The same address without the install parameter; other parameters and the hash are kept. */
export function withoutInstallLinkParam(pathname: string, search: string, hash: string): string {
  const params = new URLSearchParams(search);
  params.delete(INSTALL_LINK_PARAM);
  const rest = params.toString();
  return pathname + (rest ? `?${rest}` : '') + hash;
}
